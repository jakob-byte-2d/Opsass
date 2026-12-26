import { allDepotsFound, type Clue, type World } from '../sim/world';
import { CONFIG } from '../sim/config';
import { attachDialog, openDialog } from './dialog';
import { formatClock, formatShare } from './format';

const CAUGHT_BY: Record<Clue, string> = {
  heard: 'Det hørte radaren din.',
  seen: 'Det fikk øye på deg.',
  missile: 'Det fulgte missilet tilbake til deg.',
  drone: 'Det fant dronen din først.',
  jammer: 'Det hørte jammeren din.',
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
    const won = allDepotsFound(world);
    this.dialog.classList.toggle('won', won);
    this.dialog.querySelector('h1')!.textContent = won ? 'Du klarte det' : 'Du tapte';
    this.dialog.querySelector('p')!.textContent = reason(world);
    const facts = [
      ['Tid', formatClock(world.time)],
      ['Depoter', `${world.depots.filter((d) => d.found).length} av ${world.depots.length}`],
      ['Fienden', world.stranger.destroyed ? 'Ødelagt' : 'Ikke ødelagt'],
      ['Skrog', formatShare(world.hull / CONFIG.hull.full)],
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
  if (defeat === null) return 'Alle depotene er funnet.';
  if (defeat === 'shot') return 'Skipet ditt er skutt ned.';
  return `Det fremmede skipet tok deg igjen. ${CAUGHT_BY[defeat]}`;
}
