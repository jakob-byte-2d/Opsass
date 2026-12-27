import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import './style.css';
import { bearingTo, distance, type Point } from './sim/geometry';
import { recallDrones, sendDrone, setDroneDistance } from './sim/drones';
import { setFreeFire } from './sim/guns';
import { addMark, removeMark, setMarkKind, type Mark, type MarkKind } from './sim/marks';
import { launchMissile, setSeekDistance } from './sim/missiles';
import { echoPosition, setRadar, setReach, setSector } from './sim/radar';
import { tuneRadio } from './sim/radio';
import { dropDecoy } from './sim/threats';
import { orderCourse, orderSpeed } from './sim/vessel';
import { advanceWorld, createWorld, isOver, scouted } from './sim/world';
import { Camera } from './view/camera';
import { fitCanvas } from './view/canvas';
import { drawMap } from './view/drawMap';
import { Ending } from './view/ending';
import { Hud } from './view/hud';
import { attachMapInput } from './view/input';
import { attachMenu } from './view/menu';
import { STEERING, TAB_TOOLS, toolReach, type Tool } from './view/tools';

/** Sekunder i spillet per sekund på klokka ved 1×. */
const TIME_FACTOR = 30;
/** Lengste tidshopp per bilde, så spillet ikke raser av gårde etter en pause. */
const MAX_FRAME_SECONDS = 0.1;
/** Trykk oppå skipet gir ingen tydelig retning. */
const TAP_DEAD_ZONE = 20;
/** Så nær en markering eller et ekko, i piksler, må fingeren være for å treffe. */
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
let selectedMark: number | null = null;
/** Verktøyet spilleren stiller inn akkurat nå. */
let adjusted: Tool | null = null;
let aimedAt = 0;
/** Holder spilleren fingeren på et instrument, blir siktet stående tydelig. */
let holding = false;
let pending = 0;
let dirty = true;
let isReady = false;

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

/** Spillet venter mens menyen er åpen, og går så videre i samme fart. */
function standStill(): void {
  resumeScale = timeScale;
  timeScale = 0;
}

function moveOn(): void {
  timeScale = resumeScale;
}

/** Pakker inn en handling slik at skjermen tegnes på nytt etterpå. */
function redraws<T extends unknown[]>(action: (...args: T) => void): (...args: T) => void {
  return (...args) => {
    action(...args);
    dirty = true;
  };
}

/** En handling som stiller inn et verktøy, og derfor viser siktet tydelig. Kartet ligger i ro. */
function aims<T extends unknown[]>(tool: Tool, action: (...args: T) => void): (...args: T) => void {
  return redraws((...args: T) => {
    action(...args);
    highlight(tool);
  });
}

/** En ny avstand kan nå utenfor kartet. Da zoomer det ut, hvis ikke spilleren har flyttet det. */
function reaches<T extends unknown[]>(tool: Tool, action: (...args: T) => void): (...args: T) => void {
  return aims(tool, (...args: T) => {
    action(...args);
    showReach(tool);
  });
}

function highlight(tool: Tool): void {
  adjusted = tool;
  aimedAt = performance.now();
}

/**
 * Zoomer ut så hele siktet synes. Det varer til spilleren bytter fane eller flytter kartet.
 * Har spilleren alt flyttet det, blir det liggende.
 */
function showReach(tool: Tool): void {
  if (camera.following) camera.peek(world.vessel.position, toolReach(tool, world));
}

function openTab(): void {
  adjusted = null;
  hud.resetAim();
  camera.endPeek();
  const [first] = TAB_TOOLS[hud.tab];
  if (first) showReach(first);
}

const hud = new Hud({
  onCourse: redraws((degrees) => orderCourse(world.vessel, degrees)),
  onSpeed: redraws((knots) => orderSpeed(world.vessel, knots)),
  onTimeScale: redraws((scale) => (timeScale = scale)),
  onRadar: redraws(() => setRadar(world, !world.radar.on)),
  onReach: reaches('radar', (miles) => setReach(world, miles)),
  onSector: aims('radar', (on) => setSector(world, on)),
  onArm: redraws(arm),
  onAimAhead: redraws((tool) => aimTool(tool, world.vessel.heading)),
  onMarkScouted: redraws(markScouted),
  onMarkKind: redraws((kind) => {
    if (selectedMark !== null) setMarkKind(world, selectedMark, kind);
  }),
  onMarkRemove: redraws(() => {
    if (selectedMark !== null) removeMark(world, selectedMark);
    selectedMark = null;
  }),
  onMarkClose: redraws(() => (selectedMark = null)),
  onTune: redraws((frequency) => tuneRadio(world, frequency)),
  onMarkMessage: redraws((position, kind) => markPlace(position, kind)),
  onSeekDistance: reaches('missile', (miles) => setSeekDistance(world, miles)),
  onLaunch: redraws(() => launchMissile(world)),
  onFreeFire: redraws((on) => setFreeFire(world, on)),
  onDroneDistance: reaches('drone', (miles) => setDroneDistance(world, miles)),
  onSendDrone: redraws(() => sendDrone(world)),
  onRecallDrones: redraws(() => recallDrones(world)),
  onDecoy: redraws(() => dropDecoy(world)),
  onRestart: redraws(restart),
  onNoticeEnd: redraws(() => hud.clearNotice()),
  onTab: redraws(openTab),
});
const ending = new Ending(redraws(restart));

/** «Sikt» på et verktøy er slått på eller av. Radaren må ha en sektor for å kunne rettes. */
function arm(tool: Tool | null): void {
  adjusted = null;
  if (!tool) return;
  if (tool === 'radar') setSector(world, true);
  highlight(tool);
  showReach(tool);
}

/** Et trykk på kartet retter verktøyet med «Sikt» på. Uten et slikt gjelder det skipet. */
function tapMap(screen: Point): void {
  const here = camera.toScreen(world.vessel.position);
  if (Math.hypot(screen.x - here.x, screen.y - here.y) < TAP_DEAD_ZONE) return;
  const course = bearingTo(here, screen);
  if (hud.aimed) aimTool(hud.aimed, course);
  else orderCourse(world.vessel, course);
}

function aimTool(tool: Tool, course: number): void {
  STEERING[tool].aim(world, course);
  highlight(tool);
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
  adjusted = null;
  selectedMark = mark.id;
  camera.reveal(world.vessel.position, mark.position);
}

function advance(seconds: number): void {
  if (isOver(world)) return;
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
    if (isOver(world)) {
      timeScale = pending = 0;
      hud.clearNotice();
      ending.show(world);
    } else if (paused) timeScale = pending = 0;
  }
}

function render(): void {
  if (camera.following) camera.center = world.vessel.position;
  follow.hidden = camera.following;
  const { clientWidth: width, clientHeight: height } = canvas;
  const view = { ctx, width, height, camera, selectedMark, tools: TAB_TOOLS[hud.tab], adjusted };
  const isUnfinished = drawMap(view, world);
  hud.update(world, { timeScale, selectedMark });
  dirty = isUnfinished;
}

function resize(): void {
  fitCanvas(canvas, ctx);
  camera.resize(canvas.clientWidth, canvas.clientHeight);
  // Den første fanen viser rekkevidden sin fra start.
  if (!isReady) openTab();
  isReady = true;
  // Endret størrelse tømmer lerretet, så det tegnes straks for å unngå blink.
  render();
}

let last = performance.now();
function frame(now: number): void {
  advance(Math.min(MAX_FRAME_SECONDS, Math.max(0, now - last) / 1000));
  last = now;
  if (holding) aimedAt = now;
  if (adjusted && now - aimedAt > AIM_MS) {
    adjusted = null;
    dirty = true;
  }
  if (dirty) render();
  requestAnimationFrame(frame);
}

attachMapInput(canvas, camera, () => (dirty = true), redraws(tapMap), redraws(holdMap));
attachMenu({ onOpen: redraws(standStill), onClose: redraws(moveOn), onRestart: redraws(restart) });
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
