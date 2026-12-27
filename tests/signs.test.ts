import { expect, test } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { bearingTo, distance } from '../src/sim/geometry';
import { orderCourse, orderSpeed } from '../src/sim/vessel';
import { advanceWorld, createWorld } from '../src/sim/world';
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

test.each(ZOOMS)('skipet får systemet når det flyr til tegnet på depotet, med zoom %d', (zoom) => {
  for (const from of [0, 90, 180, 270]) {
    const world = createWorld(3);
    world.strangers = [];
    const depot = world.depots.find((d) => d.upgrade === 'guns')!;
    const camera = cameraAt(depot.position, zoom);
    const sign = camera.toWorld(signPlace(camera, depot.position, 'depot'));
    const { vessel } = world;
    const angle = (from * Math.PI) / 180;
    vessel.position = { x: sign.x + 15 * Math.sin(angle), y: sign.y - 15 * Math.cos(angle) };
    vessel.heading = bearingTo(vessel.position, sign);
    orderCourse(vessel, vessel.heading);
    orderSpeed(vessel, CONFIG.fullSpeed);
    while (distance(vessel.position, sign) > 0.5 && world.time < 3000) advanceWorld(world);
    expect(world.upgrades).toContain('guns');
  }
});

test('skipet er framme når det er over anlegget', () => {
  expect(CONFIG.depots.dockRange).toBeGreaterThan(FACILITY_RADIUS.depot);
  expect(CONFIG.mission.homeRange).toBeGreaterThan(FACILITY_RADIUS.base);
});
