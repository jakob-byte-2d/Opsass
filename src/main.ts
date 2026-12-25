import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import './style.css';
import type { Point } from './sim/geometry';
import { advanceSecond, createVessel, orderCourse, orderSpeed } from './sim/vessel';
import { Camera } from './view/camera';
import { drawMap } from './view/drawMap';
import { Hud } from './view/hud';
import { attachMapInput } from './view/input';

/** Sekunder i spillet per sekund på klokka ved 1×. */
const TIME_FACTOR = 30;
/** Lengste tidshopp per bilde, så spillet ikke raser av gårde etter en pause. */
const MAX_FRAME_SECONDS = 0.1;
const WAKE_INTERVAL = 10;
const WAKE_POINTS = 2000;

const canvas = document.querySelector<HTMLCanvasElement>('#map')!;
const ctx = canvas.getContext('2d')!;
const follow = document.querySelector<HTMLButtonElement>('#follow')!;
const camera = new Camera();
const vessel = createVessel();
const wake: Point[] = [];

let elapsed = 0;
let timeScale = 1;
let pending = 0;
let dirty = true;

/** Pakker inn en handling slik at skjermen tegnes på nytt etterpå. */
function redraws<T extends unknown[]>(action: (...args: T) => void): (...args: T) => void {
  return (...args) => {
    action(...args);
    dirty = true;
  };
}

const hud = new Hud({
  onCourse: redraws((degrees) => orderCourse(vessel, degrees)),
  onNudge: redraws((degrees) => orderCourse(vessel, vessel.orderedCourse + degrees)),
  onSpeed: redraws((knots) => orderSpeed(vessel, knots)),
  onTimeScale: redraws((scale) => (timeScale = scale)),
});

function advance(seconds: number): void {
  pending += seconds * TIME_FACTOR * timeScale;
  while (pending >= 1) {
    pending -= 1;
    elapsed += 1;
    dirty = true;
    advanceSecond(vessel);
    if (elapsed % WAKE_INTERVAL === 0 && vessel.speed > 0) {
      wake.push(vessel.position);
      if (wake.length > WAKE_POINTS) wake.shift();
    }
  }
}

function render(): void {
  if (camera.following) camera.center = vessel.position;
  follow.hidden = camera.following;
  const { clientWidth: width, clientHeight: height } = canvas;
  drawMap({ ctx, width, height, camera }, vessel, wake);
  hud.update(vessel, elapsed, timeScale);
  dirty = false;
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

let last = performance.now();
function frame(now: number): void {
  advance(Math.min(MAX_FRAME_SECONDS, Math.max(0, now - last) / 1000));
  last = now;
  if (dirty) render();
  requestAnimationFrame(frame);
}

attachMapInput(canvas, camera, () => (dirty = true));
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
