import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/covered-by-your-grace/latin-400.css';
import '@fontsource/stardos-stencil/latin-700.css';
import './style.css';
import type { Point } from './sim/geometry';
import { recallDrones, sendDrone } from './sim/drones';
import { setFreeFire } from './sim/guns';
import { cellCenter, type Cell } from './sim/grid';
import { addMark, removeMark, setMarkKind } from './sim/marks';
import { launchMissile } from './sim/missiles';
import { echoPosition, setRadar, setReach, setSector } from './sim/radar';
import { tuneRadio } from './sim/radio';
import { dropDecoy, knownThreats } from './sim/threats';
import { orderCourse, orderSpeed } from './sim/vessel';
import { CONFIG } from './sim/config';
import { advanceWorld, createWorld, isOver } from './sim/world';
import { Camera } from './view/camera';
import { fitCanvas } from './view/canvas';
import { drawMap } from './view/drawMap';
import { HAND_FONT } from './view/palette';
import { Exhaust } from './view/exhaust';
import { Ending } from './view/ending';
import { Hud } from './view/hud';
import { attachMapInput } from './view/input';
import { attachMenu } from './view/menu';
import { Speaker } from './view/radio/speaker';
import { Store } from './view/store';
import { STEERING, toolReach, toolsIn, type Tool } from './view/tools';

/** Sekunder i spillet per sekund på klokka ved 1×. */
const TIME_FACTOR = 30;
/** Lengste tidshopp per bilde, så spillet ikke raser av gårde etter en pause. */
const MAX_FRAME_SECONDS = 0.1;
/** Så nær en markering eller et ekko, i piksler, må fingeren være for å treffe. */
const FINGER_REACH = 26;

/** Hele kartet er så langt og bredt. */
const MAP_MILES = CONFIG.grid.cellSize * CONFIG.grid.cells;
/** Så lenge vises ruta til en melding spilleren trykker på. */
const POINT_MS = 6000;
/** Så lenge er siktet tydelig på kartet etter siste endring. */
const AIM_MS = 4000;

const canvas = document.querySelector<HTMLCanvasElement>('#map')!;
const ctx = canvas.getContext('2d')!;
const follow = document.querySelector<HTMLButtonElement>('#follow')!;
const overview = document.querySelector<HTMLButtonElement>('#overview')!;
const camera = new Camera();
const speaker = new Speaker();
const exhaust = new Exhaust();

const fixedSeed = seedFromUrl();
/** Et bestemt kart er til feilsøking, og skal ikke røre spillet som er lagret. */
const store = fixedSeed === null ? new Store() : null;
const saved = store?.load() ?? null;

let world = saved ?? createWorld(fixedSeed ?? randomSeed());
/** Et lagret spill venter til spilleren er klar. */
let timeScale = saved ? 0 : 1;
/** Farten tiden hadde da menyen ble åpnet. */
let resumeScale = 1;
let selectedMark: number | null = null;
/** Verktøyet spilleren stiller inn akkurat nå. */
let adjusted: Tool | null = null;
let aimedAt = 0;
/** Ruta til en melding i radiologgen, mens den vises. */
let pointed: { cell: Cell; until: number } | null = null;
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
  exhaust.reset();
  selectedMark = pointed = null;
  pending = 0;
  timeScale = resumeScale = 1;
  camera.endPeek();
  camera.follow();
  openTab();
  hud.clearNotice();
  speaker.hush();
  store?.save(world);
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
  hud.uncouple();
  camera.endPeek();
  const [first] = toolsIn(hud.tab, world);
  if (first) showReach(first);
}

const hud = new Hud({
  onTurn: redraws(turn),
  onStretch: redraws(stretch),
  onSpeed: redraws((knots) => orderSpeed(world.vessel, knots)),
  onTimeScale: redraws((scale) => (timeScale = scale)),
  onRadar: redraws(() => setRadar(world, !world.radar.on)),
  onReach: reaches('radar', (miles) => setReach(world, miles)),
  onSector: aims('radar', (on) => setSector(world, on)),
  onCouple: redraws(couple),
  onMarkKind: redraws((kind) => {
    if (selectedMark !== null) setMarkKind(world, selectedMark, kind);
  }),
  onMarkRemove: redraws(() => {
    if (selectedMark !== null) removeMark(world, selectedMark);
    selectedMark = null;
  }),
  onMarkClose: redraws(() => (selectedMark = null)),
  onTune: redraws((frequency) => tuneRadio(world, frequency)),
  onShowCell: redraws(showCell),
  onLaunch: redraws(() => launchMissile(world)),
  onFreeFire: redraws((on) => setFreeFire(world, on)),
  onSendDrone: redraws(() => sendDrone(world)),
  onRecallDrones: redraws(() => recallDrones(world)),
  onDecoy: redraws(() => dropDecoy(world)),
  onRestart: redraws(restart),
  onNoticeEnd: redraws(() => hud.clearNotice()),
  onTab: redraws(openTab),
});
const ending = new Ending(redraws(restart));

/** Gradeskiva er koblet om. Radaren må ha en sektor for å kunne rettes. */
function couple(tool: Tool | null): void {
  adjusted = null;
  if (!tool) return;
  if (tool === 'radar') setSector(world, true);
  showReach(tool);
}

/** Gradeskiva er dreid, og retter det den er koblet til. */
function turn(course: number): void {
  const { coupled } = hud;
  if (coupled) STEERING[coupled].aim(world, course);
  else orderCourse(world.vessel, course);
}

/** Gradeskiva er dratt opp eller ned. Når siktet utenfor kartet, zoomer det ut. */
function stretch(miles: number): void {
  const { coupled } = hud;
  if (!coupled) return;
  STEERING[coupled].stretch?.(world, miles);
  showReach(coupled);
}

/** Avstanden mellom to steder på kartet, målt på skjermen. */
function screenDistance(position: Point, screen: Point): number {
  const at = camera.toScreen(position);
  return Math.hypot(at.x - screen.x, at.y - screen.y);
}

/** Et trykk på kartet velger markeringen under fingeren, eller merker ekkoet eller stedet der. */
function tapMap(screen: Point): void {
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

/** Viser ruta til en melding en liten stund. Å merke den er opp til spilleren. */
function showCell(cell: Cell): void {
  selectedMark = null;
  pointed = { cell, until: performance.now() + POINT_MS };
  camera.reveal(world.vessel.position, cellCenter(cell));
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
      if (event.type === 'intercepted') speaker.say(event.intercept);
      // Et skip på synsavstand krever raske valg, så hurtigspolingen stopper.
      // Et missil er framme på noen sekunder, så spilleren får tid til å velge.
      if (event.type === 'incoming') paused = true;
      // Skipet må bremse ved soldaten, så det gjelder der også.
      if (['sighted', 'scouted', 'located', 'tooFast'].includes(event.type)) timeScale = Math.min(timeScale, 1);
    }
    if (isOver(world)) {
      timeScale = pending = 0;
      store?.save(world);
      hud.clearNotice();
      ending.show(world);
    } else if (paused) timeScale = pending = 0;
  }
}

function render(): void {
  if (camera.following) camera.center = world.vessel.position;
  follow.hidden = camera.following;
  overview.hidden = !camera.following;
  const { clientWidth: width, clientHeight: height } = canvas;
  const view = { ctx, width, height, camera, selectedMark, tab: hud.tab, tools: toolsIn(hud.tab, world), adjusted: hud.coupled ?? adjusted, pointed: pointed?.cell ?? null, exhaust };
  const isUnfinished = drawMap(view, world);
  hud.update(world, { timeScale, selectedMark });
  dirty = isUnfinished;
}

function resize(): void {
  fitCanvas(canvas, ctx);
  camera.resize(canvas.clientWidth, canvas.clientHeight);
  // Fanen som er åpen fra start, viser rekkevidden sin hvis den har noe.
  if (!isReady) openTab();
  isReady = true;
  // Endret størrelse tømmer lerretet, så det tegnes straks for å unngå blink.
  render();
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0, now - last) / 1000);
  advance(dt);
  if (timeScale > 0 && !isOver(world)) { exhaust.update(world, dt, camera.scale); dirty = true; }
  last = now;
  speaker.update(world, timeScale === 0);
  store?.update(world, now);
  if (holding) aimedAt = now;
  if (adjusted && now - aimedAt > AIM_MS) {
    adjusted = null;
    dirty = true;
  }
  if (pointed && now > pointed.until) {
    pointed = null;
    dirty = true;
  }
  if (dirty) render();
  requestAnimationFrame(frame);
}

attachMapInput(canvas, camera, () => (dirty = true), redraws(tapMap));
attachMenu({
  onOpen: redraws(standStill),
  onClose: redraws(moveOn),
  onRestart: redraws(restart),
  onSound: () => {
    speaker.toggle();
    return speaker.on;
  },
  isSoundOn: speaker.on,
  isSaved: () => store?.works ?? false,
});
document.addEventListener('pointerdown', () => (holding = true));
for (const end of ['pointerup', 'pointercancel']) {
  document.addEventListener(end, () => (holding = false));
}
follow.addEventListener('click', redraws(() => camera.follow()));
overview.addEventListener('click', redraws(() => camera.overview(MAP_MILES)));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    timeScale = 0;
    dirty = true;
    store?.save(world);
  }
});
window.addEventListener('pagehide', () => store?.save(world));
if (saved) {
  // Varslet om et missil på vei er ikke en del av spillet som er lagret.
  const [threat] = knownThreats(world);
  if (isOver(world)) ending.show(world);
  else if (threat) hud.announce({ type: 'incoming', course: threat.course }, world);
}
new ResizeObserver(resize).observe(canvas);
void document.fonts.ready.then(() => (dirty = true));
// Håndskriften brukes bare på lerretet, så nettleseren henter den ikke av seg selv.
void document.fonts.load(`17px ${HAND_FONT}`).then(() => (dirty = true));
requestAnimationFrame(frame);
