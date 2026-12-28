import { CONFIG } from '../sim/config';
import type { Point } from '../sim/geometry';
import type { World } from '../sim/world';
import { MOTORS, POINT_MILES } from './airship';
import type { Camera } from './camera';

const MAX_PUFFS = 220;

/** Under så mange piksler per nautisk mil er røyken for liten til å synes. */
const MIN_SCALE = 3;

/** En sky blir hengende i lufta der den ble sluppet ut. Alt er i nautiske mil, så røyken følger skipet og bakken når kartet zoomes. */
interface Puff extends Point {
  vx: number;
  vy: number;
  age: number;
  life: number;
  radius: number;
  dark: boolean;
}

/** Røyken fra motorene. Den er bare til å se på. */
export class Exhaust {
  private puffs: Puff[] = [];
  private carry = 0;
  private phase = 0;

  reset(): void {
    this.puffs = [];
    this.carry = 0;
    this.phase = 0;
  }

  get rotation(): number {
    return this.phase;
  }

  update({ vessel, hull, maxHull }: World, dt: number): void {
    const damage = 1 - hull / maxHull;
    const power = Math.max(0, vessel.orderedSpeed, vessel.speed) / CONFIG.fullSpeed;
    this.phase += dt * (0.5 + power);
    for (const puff of this.puffs) {
      puff.age += dt;
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
    }
    this.puffs = this.puffs.filter(({ age, life }) => age < life);
    this.carry += dt * (3 + power * 32 + damage * 18);
    const angle = (vessel.heading * Math.PI) / 180;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    while (this.carry >= 1) {
      this.carry--;
      if (this.puffs.length >= MAX_PUFFS) continue;
      const [mx, my] = MOTORS[Math.floor(Math.random() * MOTORS.length)];
      const [x, y] = [mx * POINT_MILES, (my + 12) * POINT_MILES];
      const drift = 0.3 + power * 0.65;
      this.puffs.push({
        x: vessel.position.x + x * cos - y * sin,
        y: vessel.position.y + x * sin + y * cos,
        vx: -sin * drift + (Math.random() - 0.5) * 0.45,
        vy: cos * drift + (Math.random() - 0.5) * 0.45,
        age: 0,
        life: 3 + Math.random() * 3,
        radius: 0.2 + Math.random() * 0.2,
        dark: damage > 0.28 || Math.random() < power * 0.4,
      });
    }
  }

  draw(ctx: CanvasRenderingContext2D, camera: Camera): void {
    if (camera.scale < MIN_SCALE) return;
    ctx.save();
    for (const puff of this.puffs) {
      const { x, y } = camera.toScreen(puff);
      const t = puff.age / puff.life;
      const radius = (puff.radius + t * 1.1) * camera.scale;
      const alpha = (1 - t) * 0.5;
      const smoke = ctx.createRadialGradient(x, y, 0, x, y, radius);
      smoke.addColorStop(0, puff.dark ? `rgba(24, 25, 21, ${alpha})` : `rgba(155, 155, 140, ${alpha})`);
      smoke.addColorStop(0.5, puff.dark ? `rgba(43, 44, 36, ${alpha * 0.65})` : `rgba(128, 130, 120, ${alpha * 0.6})`);
      smoke.addColorStop(1, 'rgba(90, 90, 80, 0)');
      ctx.fillStyle = smoke;
      ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
    ctx.restore();
  }
}
