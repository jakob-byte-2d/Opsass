import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import './style.css';
import { CONFIG } from './sim/config';
import { bearingTo, distance, type Point } from './sim/geometry';
import { intercept } from './sim/codes';
import { rangeAt } from './sim/fuel';
import { cellCorner, type Cell } from './sim/grid';
import { aimDrone, aimDroneAt, recallDrones, sendDrone, setDroneDistance } from './sim/drones';
import { aimInfrared } from './sim/infrared';
import { setJammer } from './sim/jammer';
import { aimMissile, aimMissileAt, launchMissile, setSeekDistance } from './sim/missiles';
import { radioClues, tuneRadio } from './sim/radio';
import { dropDecoy } from './sim/threats';
import { orderCourse, orderSpeed } from './sim/vessel';
import { advanceWorld, createWorld, setRadar } from './sim/world';
import { Camera } from './view/camera';
import { fitCanvas } from './view/canvas';
import { drawMap } from './view/drawMap';
import { Hud } from './view/hud';
import { attachMapInput } from './view/input';

/** Sekunder i spillet per sekund på klokka ved 1×. */
const TIME_FACTOR = 30;
/** Lengste tidshopp per bilde, så spillet ikke raser av gårde etter en pause. */
const MAX_FRAME_SECONDS = 0.1;
/** Trykk oppå skipet gir ingen tydelig retning. */
const TAP_DEAD_ZONE = 20;
const WAKE_INTERVAL = 10;
const WAKE_POINTS = 2000;

const canvas = document.querySelector<HTMLCanvasElement>('#map')!;
const ctx = canvas.getContext('2d')!;
const follow = document.querySelector<HTMLButtonElement>('#follow')!;
const camera = new Camera();

let world = createWorld(seedFromUrl() ?? randomSeed());
let wake: Point[] = [];
let timeScale = 1;
let showBearings = true;
let interceptShown = false;
let pending = 0;
let dirty = true;

/** `?seed=123` gir samme kart hver gang, til feilsøking. */
function seedFromUrl(): number | null {
  const value = new URLSearchParams(location.search).get('seed');
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

function restart(): void {
  world = createWorld(randomSeed());
  wake = [];
  interceptShown = false;
  pending = 0;
  timeScale = 1;
  camera.following = true;
  hud.clearNotice();
}

/** Pakker inn en handling slik at skjermen tegnes på nytt etterpå. */
function redraws<T extends unknown[]>(action: (...args: T) => void): (...args: T) => void {
  return (...args) => {
    action(...args);
    dirty = true;
  };
}

const hud = new Hud({
  onCourse: redraws((degrees) => orderCourse(world.vessel, degrees)),
  onNudge: redraws((degrees) => orderCourse(world.vessel, world.vessel.orderedCourse + degrees)),
  onSpeed: redraws((knots) => orderSpeed(world.vessel, knots)),
  onTimeScale: redraws((scale) => (timeScale = scale)),
  onRadar: redraws(() => {
    setRadar(world, !world.radar.on);
    if (world.radar.on && camera.following) camera.fit(CONFIG.radar.range);
  }),
  onToggleBearings: redraws(() => (showBearings = !showBearings)),
  onTune: redraws((frequency) => tuneRadio(world, frequency)),
  onTuneSteps: redraws((steps) =>
    tuneRadio(world, world.radio.frequency + steps * CONFIG.radio.step),
  ),
  onAim: redraws((degrees) => aimInfrared(world, degrees)),
  onAimBy: redraws((degrees) => aimInfrared(world, world.infrared.course + degrees)),
  onMissileCourse: redraws((degrees) => aimMissile(world, degrees)),
  onMissileCourseBy: redraws((degrees) => aimMissile(world, world.launcher.course + degrees)),
  onSeekBy: redraws((miles) => setSeekDistance(world, world.launcher.seekFrom + miles)),
  onLaunch: redraws(() => launchMissile(world)),
  onDroneCourse: redraws((degrees) => aimDrone(world, degrees)),
  onDroneCourseBy: redraws((degrees) => aimDrone(world, world.hangar.course + degrees)),
  onDroneDistanceBy: redraws((miles) => setDroneDistance(world, world.hangar.distance + miles)),
  onSendDrone: redraws(() => sendDrone(world)),
  onRecallDrones: redraws(() => recallDrones(world)),
  onDecoy: redraws(() => dropDecoy(world)),
  onJammer: redraws(() => {
    setJammer(world, !world.jammer.on);
    if (world.jammer.on && camera.following) camera.fit(CONFIG.jammer.range);
  }),
  onRestart: redraws(restart),
  onTab: redraws(() => {
    if (!camera.following) return;
    if (hud.openPanel === 'panel-missiles') {
      camera.fit(CONFIG.missiles.maxSeekFrom / 2 + CONFIG.missiles.seekLength);
    }
    if (hud.openPanel === 'panel-drones') camera.fit(CONFIG.drones.maxDistance);
  }),
});

/** Et trykk på kartet velger retning for det som er oppe: sikte, sensor eller skipets kurs. */
function pointAt(screen: Point): void {
  const vesselAt = camera.toScreen(world.vessel.position);
  if (Math.hypot(screen.x - vesselAt.x, screen.y - vesselAt.y) < TAP_DEAD_ZONE) return;
  const target = camera.toWorld(screen);
  const course = bearingTo(world.vessel.position, target);
  if (hud.openPanel === 'panel-missiles') aimMissileAt(world, target);
  else if (hud.openPanel === 'panel-drones') aimDroneAt(world, target);
  else if (hud.openPanel === 'panel-infrared') aimInfrared(world, course);
  else orderCourse(world.vessel, course);
}

function advance(seconds: number): void {
  if (world.defeat) return;
  pending += seconds * TIME_FACTOR * timeScale;
  while (pending >= 1) {
    let paused = false;
    pending -= 1;
    dirty = true;
    for (const event of advanceWorld(world)) {
      hud.announce(event, world);
      // Et skip på synsavstand krever raske valg, så hurtigspolingen stopper.
      // Et missil er framme på noen sekunder, så spilleren får tid til å velge.
      if (event.type === 'incoming') paused = true;
      if (event.type === 'message') showClue(event.frequency);
      if (event.type === 'intercepted') showIntercept();
      if (event.type === 'lowFuel' && camera.following) {
        camera.fit(rangeAt(world, world.vessel.orderedSpeed));
      }
      if (event.type === 'sighted' || event.type === 'lowFuel') {
        timeScale = Math.min(timeScale, 1);
      }
    }
    if (world.defeat || paused) timeScale = 0;
    if (paused) pending = 0;
    if (world.time % WAKE_INTERVAL === 0 && world.vessel.speed > 0) {
      wake.push(world.vessel.position);
      if (wake.length > WAKE_POINTS) wake.shift();
    }
  }
}

/** Når ruta til et depot er kjent, zoomer kartet ut så spilleren ser hvor den er. */
function showClue(frequency: number): void {
  const clue = radioClues(world).find((c) => c.frequency === frequency);
  if (!clue || clue.column === null || clue.row === null) return;
  fitCell({ column: clue.column, row: clue.row });
}

/** Bare den første lesbare meldingen flytter kartet, for det kommer mange. */
function showIntercept(): void {
  const position = intercept(world)?.position;
  if (!position || interceptShown) return;
  interceptShown = true;
  fitCell(position);
}

function fitCell(cell: Cell): void {
  if (!camera.following) return;
  const corner = cellCorner(cell);
  camera.fit(distance(world.vessel.position, corner) + CONFIG.grid.cellSize);
}

function render(): void {
  if (camera.following) camera.center = world.vessel.position;
  follow.hidden = camera.following;
  const { clientWidth: width, clientHeight: height } = canvas;
  const showInfrared = hud.openPanel === 'panel-infrared';
  const showAim = hud.openPanel === 'panel-missiles';
  const showDroneAim = hud.openPanel === 'panel-drones';
  drawMap(
    { ctx, width, height, camera, showBearings, showInfrared, showAim, showDroneAim },
    world,
    wake,
  );
  hud.update(world, { timeScale, showBearings });
  dirty = false;
}

function resize(): void {
  fitCanvas(canvas, ctx);
  camera.resize(canvas.clientWidth, canvas.clientHeight);
  // Endret størrelse tømmer lerretet, så det tegnes straks for å unngå blink.
  render();
}

let last = performance.now();
function frame(now: number): void {
  advance(Math.min(MAX_FRAME_SECONDS, Math.max(0, now - last) / 1000));
  last = now;
  if (dirty) render();
  requestAnimationFrame(frame);
}

attachMapInput(canvas, camera, () => (dirty = true), redraws(pointAt));
follow.addEventListener('click', redraws(() => (camera.following = true)));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    timeScale = 0;
    dirty = true;
  }
});
new ResizeObserver(resize).observe(canvas);
void document.fonts.ready.then(() => (dirty = true));
requestAnimationFrame(frame);
