import { isRescued } from '../sim/mission';
import type { Clue, World } from '../sim/world';
import { attachDialog, openDialog } from './dialog';
import { formatClock, formatShare } from './format';

const CAUGHT_BY: Record<Clue, string> = {
  station: 'A radar station gave you away.',
  heard: 'It heard your radar.',
  seen: 'It spotted you.',
  missile: 'It followed your missile back to you.',
  drone: 'It followed the course of your drone back to you.',
};

/** Sluttskjermen for seier og tap. Lukkes den, kan spilleren fortsatt se på kartet. */
export class Ending {
  private readonly dialog: HTMLDialogElement;

  constructor(onRestart: () => void) {
    this.dialog = attachDialog('ending', () => {});
    document.querySelector('#ending-close')!.addEventListener('click', () => this.dialog.close());
    document.querySelector('#ending-restart')!.addEventListener('click', () => {
      this.dialog.close();
      onRestart();
    });
  }

  show(world: World): void {
    const won = isRescued(world);
    this.dialog.classList.toggle('won', won);
    this.dialog.querySelector('h1')!.textContent = won ? 'Mission complete' : 'You lost';
    this.dialog.querySelector('p')!.textContent = reason(world);
    const facts = [
      ['Time', formatClock(world.time)],
      ['Soldier', won ? 'Rescued' : world.mission.aboardAt === null ? 'Still missing' : 'Lost with the ship'],
      ['Depots', `${world.depots.filter((d) => d.visited).length} of ${world.depots.length}`],
      ['Enemy ships', `${world.strangers.filter((s) => s.destroyed).length} of ${world.strangers.length} destroyed`],
      ['Hull', formatShare(world.hull / world.maxHull)],
    ];
    this.dialog.querySelector('dl')!.replaceChildren(
      ...facts.map(([name, value]) => {
        const row = document.createElement('div');
        const [term, detail] = [document.createElement('dt'), document.createElement('dd')];
        term.textContent = name;
        detail.textContent = value;
        row.append(term, detail);
        return row;
      }),
    );
    openDialog(this.dialog);
  }
}

function reason({ defeat }: World): string {
  if (defeat === null) return 'The soldier is safely back at base.';
  if (defeat === 'shot') return 'Your ship was shot down.';
  return `An enemy ship caught up with you. ${CAUGHT_BY[defeat]}`;
}
