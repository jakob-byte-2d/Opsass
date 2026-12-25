import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import '@fontsource/b612-mono/latin-400.css';
import '@fontsource/b612-mono/latin-700.css';
import './style.css';
import { advanceMinute, setDestination, stop } from './sim/advance';
import { createGame } from './sim/createGame';
import type { GameState } from './sim/state';
import { Camera } from './view/camera';
import { drawMap } from './view/drawMap';
import { formatDuration } from './view/format';
import { Hud } from './view/hud';
import { attachInput } from './view/input';

/** Spillminutter per sekund ved 1×. */
const MINUTES_PER_SECOND = 10;
/** Lengste tidshopp per bilde, så spillet ikke raser av gårde etter en pause. */
const MAX_FRAME_SECONDS = 0.1;
const PULSE_SECONDS = 1.2;

const canvas = document.querySelector<HTMLCanvasElement>('#map')!;
const ctx = canvas.getContext('2d')!;
const recenter = document.querySelector<HTMLButtonElement>('#recenter')!;
const camera = new Camera();
const hiddenSignals = new Set<string>();

let state: GameState = createGame(chooseSeed());
let speed = 0;
let pendingMinutes = 0;
let pulse = 0;
let dirty = true;

/** `?seed=123` gir samme kart hver gang, til feilsøking. */
function chooseSeed(): number {
  const fromUrl = new URLSearchParams(location.search).get('seed');
  const seed = fromUrl === null ? NaN : Number(fromUrl);
  return Number.isInteger(seed) ? seed : Math.floor(Math.random() * 2 ** 31);
}

const hud = new Hud({
  onStop: () => {
    stop(state);
    dirty = true;
  },
  onSpeed: setSpeed,
  onToggleSignal: (label) => {
    if (!hiddenSignals.delete(label)) hiddenSignals.add(label);
    dirty = true;
  },
});

function setSpeed(next: number): void {
  speed = next;
  dirty = true;
}

function newGame(): void {
  state = createGame(Math.floor(Math.random() * 2 ** 31));
  hiddenSignals.clear();
  camera.reset();
  updateRecenter();
  hud.hideNotice();
  pendingMinutes = 0;
  pulse = 0;
  setSpeed(1);
}

function showEnd(): void {
  setSpeed(0);
  const found = state.depots.filter((d) => d.discovered).length;
  const time = formatDuration(state.time);
  hud.showPanel(
    state.status === 'won'
      ? {
          title: 'Alle depotene er funnet',
          paragraphs: [`Du brukte ${time} og ${state.bearings.length} peilinger.`],
          action: 'Spill på nytt kart',
          onAction: newGame,
        }
      : {
          title: 'Tanken er tom',
          paragraphs: [`Skipet driver etter ${time}. Du fant ${found} av ${state.depots.length} depoter.`],
          action: 'Prøv et nytt kart',
          onAction: newGame,
        },
  );
}

function advance(seconds: number): void {
  if (speed === 0) return;
  pendingMinutes += seconds * MINUTES_PER_SECOND * speed;
  while (pendingMinutes >= 1 && state.status === 'underway') {
    pendingMinutes -= 1;
    dirty = true;
    for (const event of advanceMinute(state)) {
      hud.announce(event);
      if (event.type === 'bearing') pulse = 1;
    }
  }
  if (state.status !== 'underway') showEnd();
}

function resize(): void {
  const { clientWidth: width, clientHeight: height } = canvas;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  camera.resize(width, height);
  // Endret størrelse tømmer lerretet, så det tegnes straks for å unngå blink.
  render();
}

function render(): void {
  const { clientWidth: width, clientHeight: height } = canvas;
  drawMap({ ctx, width, height, camera, hiddenSignals, pulse }, state);
  hud.update(state, speed, hiddenSignals);
  dirty = false;
}

function updateRecenter(): void {
  recenter.hidden = !camera.isZoomed;
  dirty = true;
}

let last = performance.now();
function frame(now: number): void {
  const seconds = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000);
  last = now;
  advance(seconds);
  if (pulse > 0) {
    pulse = Math.max(0, pulse - seconds / PULSE_SECONDS);
    dirty = true;
  }
  if (dirty) render();
  requestAnimationFrame(frame);
}

attachInput(
  canvas,
  camera,
  (screen) => {
    setDestination(state, camera.toWorld(screen));
    dirty = true;
  },
  updateRecenter,
);
recenter.addEventListener('click', () => {
  camera.reset();
  updateRecenter();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setSpeed(0);
});
new ResizeObserver(resize).observe(canvas);
void document.fonts.ready.then(() => (dirty = true));

hud.showPanel({
  title: 'Finn tre skjulte depoter',
  paragraphs: [
    'Kartet er tomt. Depotene sender av og til et signal, og hvert signal gir en peilelinje fra der skipet er.',
    'Linjene er litt unøyaktige. Flytt skipet og se hvor linjer med samme bokstav krysser hverandre.',
    'Trykk på kartet for å sette kurs. Et depot fyller tanken når du finner det.',
  ],
  action: 'Start',
  onAction: () => setSpeed(1),
});
requestAnimationFrame(frame);
