import { packWorld, unpackWorld } from '../sim/save';
import type { World } from '../sim/world';

const STORED = 'opsass-game';
/** Android kan avslutte appen uten å si fra, så spillet lagres også mens det går. */
const SAVE_MS = 2000;

/** Det pågående spillet, lagret i nettleseren. */
export class Store {
  /** Om den siste lagringen gikk bra. */
  works = false;
  private saved = '';
  private savedAt = -Infinity;

  load(): World | null {
    try {
      const text = localStorage.getItem(STORED);
      return text === null ? null : unpackWorld(text);
    } catch {
      return null;
    }
  }

  save(world: World): void {
    const text = packWorld(world);
    if (this.works && text === this.saved) return;
    try {
      localStorage.setItem(STORED, text);
      this.saved = text;
      this.works = true;
    } catch {
      this.works = false;
    }
  }

  /** Kalles for hvert bilde, og lagrer med jevne mellomrom. */
  update(world: World, now: number): void {
    if (now - this.savedAt < SAVE_MS) return;
    this.savedAt = now;
    this.save(world);
  }
}
