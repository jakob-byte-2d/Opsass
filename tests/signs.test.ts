import { expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { distance } from '../src/sim/geometry';
import { createWorld } from '../src/sim/world';
import { Camera } from '../src/view/camera';
import { FACILITY_RADIUS, signPlace } from '../src/view/facility';

const ZOOMS = [0.1, 0.3, 0.6, 1, 2, 6];

function cameraAt(center: { x: number; y: number }, zoom: number): Camera {
  const camera = new Camera();
  camera.resize(390, 430);
  camera.center = center;
  camera.zoomAt({ x: 195, y: 215 }, zoom);
  return camera;
}

test.each(ZOOMS)('skipet er hjemme når det er ved tegnet på basen, med zoom %d', (zoom) => {
  const { base } = createWorld(3).mission;
  const camera = cameraAt(base, zoom);
  const sign = camera.toWorld(signPlace(camera, base, 'base'));
  expect(distance(sign, base)).toBeLessThan(CONFIG.mission.homeRange);
});

test('skipet er framme når det er over anlegget', () => {
  expect(CONFIG.mission.homeRange).toBeGreaterThan(FACILITY_RADIUS.base);
});
