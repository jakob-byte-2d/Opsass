import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import './style.css';
import { CONFIG } from './sim/config';
import { bearingTo, distance, type Point } from './sim/geometry';
import { aimDrone, recallDrones, sendDrone, setDroneDistance } from './sim/drones';
import { setFreeFire } from './sim/guns';
import { aimInfrared, infraredCourse } from './sim/infrared';
import { setJammer } from './sim/jammer';
import { addMark, removeMark, setMarkKind, type Mark } from './sim/marks';
import { aimMissile, launchMissile, setSeekDistance } from './sim/missiles';
import { aimSector, echoPosition, setRadar, setReach, setSector } from './sim/radar';
import { tuneRadio } from './sim/radio';
import { dropDecoy } from './sim/threats';
import { orderCourse, orderSpeed } from './sim/vessel';
import { advanceWorld, createWorld, scouted } from './sim/world';
import { Camera } from './view/camera';
import { fitCanvas } from './view/canvas';
import { aimOf, aimReach } from './view/drawAim';
import { drawMap } from './view/drawMap';
import { Hud } from './view/hud';
import { attachMapInput } from './view/input';
import { attachMenu } from './view/menu';

/** Sekunder i spillet per sekund på klokka ved 1×. */
const TIME_FACTOR = 30;
/** Lengste tidshopp per bilde, så spillet ikke raser av gårde etter en pause. */
const MAX_FRAME_SECONDS = 0.1;
/** Trykk oppå skipet gir ingen tydelig retning. */
const TAP_DEAD_ZONE = 20;
/** Så nær et ekko, i nautiske mil, må et trykk på radaren være for å treffe det. */
const ECHO_REACH = 1.2;
/** Så nær en markering, i piksler, må fingeren være for å velge den. */
const MARK_REACH = 26;

/** Så lenge er siktet tydelig på kartet etter siste endring. */
const AIM_MS = 4000;

const canvas = document.querySelector<HTMLCanvasElement>('#map')!;
const ctx = canvas.getContext('2d')!;
const follow = document.querySelector<HTMLButtonElement>('#follow')!;
const camera = new Camera();

let world = createWorld(seedFromUrl() ?? randomSeed());
let timeScale = 1;
/** Farten tiden hadde da menyen ble åpnet. */
let resumeScale = 1;
let showOldBearings = true;
let selectedMark: number | null = null;
let isAiming = false;
let aimedAt = 0;
/** Holder spilleren fingeren på et instrument, blir siktet stående tydelig. */
let holding = false;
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
  selectedMark = null;
  pending = 0;
  timeScale = resumeScale = 1;
  camera.endPeek();
  camera.following = true;
  openTab();
  hud.clearNotice();
}

/** Pakker inn en handling slik at skjermen tegnes på nytt etterpå. */
function redraws<T extends unknown[]>(action: (...args: T) => void): (...args: T) => void {
  return (...args) => {
    action(...args);
    dirty = true;
  };
}

/** En handling som stiller inn et instrument, og derfor viser siktet tydelig på kartet. */
function aims<T extends unknown[]>(action: (...args: T) => void): (...args: T) => void {
  return redraws((...args: T) => {
    action(...args);
    isAiming = true;
    aimedAt = performance.now();
    showReach();
  });
}

/** Zoomer ut så hele siktet synes. Det varer til spilleren bytter fane eller flytter kartet. */
function showReach(): void {
  const aim = aimOf(hud.openPanel);
  const reach = aim && aimReach(aim, world);
  if (reach !== null) camera.peek(world.vessel.position, reach);
}

function openTab(): void {
  isAiming = false;
  camera.endPeek();
  // Har spilleren flyttet kartet, blir det liggende til noe stilles inn.
  if (camera.following) showReach();
}

const hud = new Hud({
  onCourse: redraws((degrees) => orderCourse(world.vessel, degrees)),
  onNudge: redraws((degrees) => orderCourse(world.vessel, world.vessel.orderedCourse + degrees)),
  onSpeed: redraws((knots) => orderSpeed(world.vessel, knots)),
  onTimeScale: redraws((scale) => (timeScale = scale)),
  onRadar: redraws(() => setRadar(world, !world.radar.on)),
  onReach: aims((miles) => setReach(world, miles)),
  onSector: aims(() => setSector(world, !world.radar.sector.on)),
  onSectorCourse: aims((degrees) => aimSector(world, degrees)),
  onSectorCourseBy: aims((degrees) => aimSector(world, world.radar.sector.course + degrees)),
  onMarkEcho: redraws(markEcho),
  onMarkScouted: redraws(markScouted),
  onMarkKind: redraws((kind) => {
    if (selectedMark !== null) setMarkKind(world, selectedMark, kind);
  }),
  onMarkRemove: redraws(() => {
    if (selectedMark !== null) removeMark(world, selectedMark);
    selectedMark = null;
  }),
  onMarkClose: redraws(() => (selectedMark = null)),
  onToggleBearings: redraws(() => (showOldBearings = !showOldBearings)),
  onTune: redraws((frequency) => tuneRadio(world, frequency)),
  onTuneSteps: redraws((steps) =>
    tuneRadio(world, world.radio.frequency + steps * CONFIG.radio.step),
  ),
  onAim: aims((degrees) => aimInfrared(world, degrees)),
  onAimBy: aims((degrees) => aimInfrared(world, infraredCourse(world) + degrees)),
  onMissileCourse: aims((degrees) => aimMissile(world, degrees)),
  onMissileCourseBy: aims((degrees) => aimMissile(world, world.launcher.course + degrees)),
  onSeekDistance: aims((miles) => setSeekDistance(world, miles)),
  onLaunch: redraws(() => launchMissile(world)),
  onFreeFire: aims((on) => setFreeFire(world, on)),
  onDroneCourse: aims((degrees) => aimDrone(world, degrees)),
  onDroneCourseBy: aims((degrees) => aimDrone(world, world.hangar.course + degrees)),
  onDroneDistance: aims((miles) => setDroneDistance(world, miles)),
  onSendDrone: redraws(() => sendDrone(world)),
  onRecallDrones: redraws(() => recallDrones(world)),
  onDecoy: redraws(() => dropDecoy(world)),
  onJammer: redraws(() => setJammer(world, !world.jammer.on)),
  onRestart: redraws(restart),
  onTab: redraws(openTab),
});

/** Et trykk på kartet setter alltid kursen til skipet. Missiler og droner styres fra fanene. */
function steerTo(screen: Point): void {
  const vesselAt = camera.toScreen(world.vessel.position);
  if (Math.hypot(screen.x - vesselAt.x, screen.y - vesselAt.y) < TAP_DEAD_ZONE) return;
  orderCourse(world.vessel, bearingTo(world.vessel.position, camera.toWorld(screen)));
}

/** Å holde inne på kartet velger markeringen under fingeren, eller setter en ny. */
function holdMap(screen: Point): void {
  const near = world.marks.find((mark) => {
    const at = camera.toScreen(mark.position);
    return Math.hypot(at.x - screen.x, at.y - screen.y) < MARK_REACH;
  });
  selectedMark = (near ?? addMark(world, camera.toWorld(screen))).id;
}

/** Merker ekkoet nærmest trykket, eller selve stedet når ingen ekko er i nærheten. */
function markEcho(offset: Point): void {
  const { position } = world.vessel;
  const point = { x: position.x + offset.x, y: position.y + offset.y };
  let best: { position: Point; miles: number } | null = null;
  // Det nyeste ekkoet vinner når flere ligger like nær.
  for (const echo of world.echoes) {
    const at = echoPosition(echo);
    // På skjermen ligger ekkoet i forhold til der skipet var.
    const drawn = {
      x: position.x + at.x - echo.origin.x,
      y: position.y + at.y - echo.origin.y,
    };
    const miles = distance(drawn, point);
    if (miles < ECHO_REACH && miles <= (best?.miles ?? ECHO_REACH)) best = { position: at, miles };
  }
  selectAndReveal(addMark(world, best?.position ?? point));
}

/** Merker det dronene ser nå. Et depot som alt er merket, får ikke en ny markering. */
function markScouted(): void {
  for (const { kind, position } of scouted(world)) {
    if (kind === 'wreck') continue;
    const known = world.marks.find((mark) => distance(mark.position, position) < 0.1);
    selectAndReveal(known ?? addMark(world, position, kind));
  }
}

/** En markering satt fra en fane kan ligge utenfor det kartet viser. */
function selectAndReveal(mark: Mark): void {
  isAiming = false;
  selectedMark = mark.id;
  camera.reveal(world.vessel.position, mark.position);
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
      // En ny melding kan gjelde en rute utenfor det kartet viser.
      if (event.type === 'message' && camera.following) showReach();
      // Et skip på synsavstand krever raske valg, så hurtigspolingen stopper.
      // Et missil er framme på noen sekunder, så spilleren får tid til å velge.
      if (event.type === 'incoming') paused = true;
      if (event.type === 'sighted' || event.type === 'scouted') timeScale = Math.min(timeScale, 1);
    }
    if (world.defeat || paused) timeScale = 0;
    if (paused) pending = 0;
  }
}

function render(): void {
  if (camera.following) camera.center = world.vessel.position;
  follow.hidden = camera.following;
  const { clientWidth: width, clientHeight: height } = canvas;
  const aim = aimOf(hud.openPanel);
  const view = { ctx, width, height, camera, selectedMark, aim, isAiming };
  const isUnfinished = drawMap(view, world);
  hud.update(world, { timeScale, showOldBearings, selectedMark });
  dirty = isUnfinished;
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
  if (holding) aimedAt = now;
  if (isAiming && now - aimedAt > AIM_MS) {
    isAiming = false;
    dirty = true;
  }
  if (dirty) render();
  requestAnimationFrame(frame);
}

attachMapInput(canvas, camera, () => (dirty = true), redraws(steerTo), redraws(holdMap));
attachMenu({
  onOpen: redraws(() => {
    resumeScale = timeScale;
    timeScale = 0;
  }),
  onClose: redraws(() => (timeScale = resumeScale)),
  onRestart: redraws(restart),
});
document.addEventListener('pointerdown', () => (holding = true));
for (const end of ['pointerup', 'pointercancel']) {
  document.addEventListener(end, () => (holding = false));
}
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
