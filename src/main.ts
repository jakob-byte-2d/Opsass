import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import './style.css';
import { bearingTo, distance, pointAlong, type Point } from './sim/geometry';
import { recallDrones, sendDrone, setDroneDistance } from './sim/drones';
import { setFreeFire } from './sim/guns';
import { setInfrared } from './sim/infrared';
import { setJammer } from './sim/jammer';
import { addMark, removeMark, setMarkKind, type Mark, type MarkKind } from './sim/marks';
import { launchMissile, setSeekDistance } from './sim/missiles';
import { echoPosition, setRadar, setReach, setSector } from './sim/radar';
import { tuneRadio } from './sim/radio';
import { dropDecoy } from './sim/threats';
import { orderCourse, orderSpeed } from './sim/vessel';
import { advanceWorld, createWorld, scouted } from './sim/world';
import { Camera } from './view/camera';
import { fitCanvas } from './view/canvas';
import { drawMap } from './view/drawMap';
import { handlePoint } from './view/drawTools';
import { Hud } from './view/hud';
import { attachMapInput, type Grab } from './view/input';
import { attachMenu } from './view/menu';
import {
  isSteerable,
  steerableCourse,
  STEERING,
  toolOf,
  toolReach,
  type Steerable,
} from './view/tools';

/** Sekunder i spillet per sekund på klokka ved 1×. */
const TIME_FACTOR = 30;
/** Lengste tidshopp per bilde, så spillet ikke raser av gårde etter en pause. */
const MAX_FRAME_SECONDS = 0.1;
/** Trykk oppå skipet gir ingen tydelig retning. */
const TAP_DEAD_ZONE = 20;
/** Så nær en markering, et ekko eller et sikte, i piksler, må fingeren være for å treffe. */
const FINGER_REACH = 26;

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

/**
 * Zoomer ut så siktet i den åpne fanen og radarbildet synes. Det varer til spilleren bytter fane
 * eller flytter kartet.
 */
function showReach(): void {
  const tool = toolOf(hud.openPanel);
  const reach = Math.max(
    (tool && toolReach(tool, world)) ?? 0,
    world.radar.on ? world.radar.reach : 0,
  );
  if (reach > 0) camera.peek(world.vessel.position, reach);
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
  onRadar: redraws(() => {
    setRadar(world, !world.radar.on);
    if (camera.following) showReach();
  }),
  onReach: aims((miles) => setReach(world, miles)),
  onSector: aims(() => setSector(world, !world.radar.sector.on)),
  onAim: aims((tool, course) => STEERING[tool].aim(world, course)),
  onAimAhead: aims((tool) => STEERING[tool].aim(world, world.vessel.heading)),
  onInfrared: redraws(() => setInfrared(world, !world.infrared.on)),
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
  onMarkMessage: redraws((position, kind) => markPlace(position, kind)),
  onSeekDistance: aims((miles) => setSeekDistance(world, miles)),
  onLaunch: redraws(() => launchMissile(world)),
  onFreeFire: aims((on) => setFreeFire(world, on)),
  onDroneDistance: aims((miles) => setDroneDistance(world, miles)),
  onSendDrone: redraws(() => sendDrone(world)),
  onRecallDrones: redraws(() => recallDrones(world)),
  onDecoy: redraws(() => dropDecoy(world)),
  onJammer: redraws(() => setJammer(world, !world.jammer.on)),
  onRestart: redraws(restart),
  onTab: redraws(openTab),
});

/** Et trykk på kartet setter alltid kursen til skipet. Verktøy rettes ved å dra i siktet. */
function steerTo(screen: Point): void {
  const vesselAt = camera.toScreen(world.vessel.position);
  if (Math.hypot(screen.x - vesselAt.x, screen.y - vesselAt.y) < TAP_DEAD_ZONE) return;
  orderCourse(world.vessel, bearingTo(world.vessel.position, camera.toWorld(screen)));
}

/** Avstanden mellom to steder på kartet, målt på skjermen. */
function screenDistance(position: Point, screen: Point): number {
  const at = camera.toScreen(position);
  return Math.hypot(at.x - screen.x, at.y - screen.y);
}

/** Å holde inne på kartet velger markeringen under fingeren, eller merker ekkoet eller stedet der. */
function holdMap(screen: Point): void {
  const near = world.marks.find((mark) => screenDistance(mark.position, screen) < FINGER_REACH);
  selectedMark = (near ?? addMark(world, echoAt(screen) ?? camera.toWorld(screen))).id;
}

/** Ekkoet nærmest fingeren. Det nyeste vinner når flere ligger like nær. */
function echoAt(screen: Point): Point | null {
  let best: Point | null = null;
  let nearest = FINGER_REACH;
  for (const echo of world.echoes) {
    const position = echoPosition(echo);
    const away = screenDistance(position, screen);
    if (away > nearest) continue;
    nearest = away;
    best = position;
  }
  return best;
}

/** Siktet i den åpne fanen kan gripes i håndtaket, eller hvor som helst på linja ut til det. */
function grabAim(screen: Point): Grab | null {
  const tool = toolOf(hud.openPanel);
  const course = steerableCourse(tool, world);
  if (tool === null || !isSteerable(tool) || course === null) return null;
  const here = camera.toScreen(world.vessel.position);
  const { clientWidth: width, clientHeight: height } = canvas;
  const radioCorner = hud.radioCorner;
  const handle = handlePoint({ width, height, camera, radioCorner }, world, course);
  const reach = Math.hypot(handle.x - here.x, handle.y - here.y);
  const out = Math.hypot(screen.x - here.x, screen.y - here.y);
  const line = pointAlong(here, course, Math.min(out, reach));
  if (out < TAP_DEAD_ZONE || Math.hypot(screen.x - line.x, screen.y - line.y) > FINGER_REACH) {
    return null;
  }
  return {
    onHandle: Math.hypot(screen.x - handle.x, screen.y - handle.y) <= FINGER_REACH,
    turn: (at) => turnAim(tool, at),
  };
}

const turnAim = aims((tool: Steerable, screen: Point) => {
  const here = camera.toScreen(world.vessel.position);
  // Helt inntil skipet er retningen for ustø til å bruke.
  if (Math.hypot(screen.x - here.x, screen.y - here.y) < TAP_DEAD_ZONE) return;
  STEERING[tool].aim(world, bearingTo(here, screen));
});

/** Merker det dronene ser nå. */
function markScouted(): void {
  for (const { kind, position } of scouted(world)) {
    if (kind === 'wreck') continue;
    markPlace(position, kind);
  }
}

/** Et sted som alt er merket, får ikke en ny markering. */
function markPlace(position: Point, kind: MarkKind): void {
  const known = world.marks.find((mark) => distance(mark.position, position) < 0.1);
  selectAndReveal(known ?? addMark(world, position, kind));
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
  const tool = toolOf(hud.openPanel);
  const { radioCorner } = hud;
  const view = {
    ctx,
    width,
    height,
    camera,
    selectedMark,
    tool,
    isAiming,
    showOldBearings,
    radioCorner,
  };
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

attachMapInput(canvas, camera, () => (dirty = true), redraws(steerTo), redraws(holdMap), grabAim);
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
