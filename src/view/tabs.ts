/**
 * Faner etter vanlig mønster: trykk eller piltaster bytter, og bare ett panel vises. Et panel kan
 * også åpnes av en knapp utenfor faneraden.
 */
export class Tabs {
  private readonly tabs: HTMLElement[];
  private readonly panels: HTMLElement[];
  /** Id-en til panelet som vises. */
  active = '';
  /** Fanen som sist var åpen. */
  private lastTab = '';

  constructor(
    list: HTMLElement,
    private readonly onChange: () => void,
  ) {
    this.tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    this.panels = [...document.querySelectorAll<HTMLElement>('.panel')];
    this.tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => this.open(panelOf(tab)));
      tab.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step === undefined) return;
        const next = this.tabs[(i + step + this.tabs.length) % this.tabs.length];
        this.open(panelOf(next));
        next.focus();
      });
    });
    this.show(panelOf(this.tabs[0]));
  }

  open(panel: string): void {
    this.show(panel);
    this.onChange();
  }

  /** Åpner et panel uten egen fane, eller går tilbake til fanen hvis det alt er åpent. */
  toggle(panel: string): void {
    this.open(this.active === panel ? this.lastTab : panel);
  }

  private show(panel: string): void {
    this.active = panel;
    if (this.tabs.some((tab) => panelOf(tab) === panel)) this.lastTab = panel;
    for (const tab of this.tabs) {
      tab.setAttribute('aria-selected', String(panelOf(tab) === panel));
      // Raden skal kunne nås med tastatur også når ingen av fanene er åpne.
      tab.tabIndex = panelOf(tab) === this.lastTab ? 0 : -1;
    }
    for (const element of this.panels) element.hidden = element.id !== panel;
  }
}

function panelOf(tab: HTMLElement): string {
  return tab.getAttribute('aria-controls')!;
}
