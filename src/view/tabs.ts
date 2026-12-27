/** Faner etter vanlig mønster: trykk eller piltaster bytter, og bare ett panel vises. */
export class Tabs {
  private readonly tabs: HTMLElement[];
  /** Id-en til panelet som vises. */
  active = '';

  constructor(
    list: HTMLElement,
    private readonly onChange: () => void,
    first: string,
  ) {
    this.tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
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
    this.show(first);
  }

  open(panel: string): void {
    this.show(panel);
    this.onChange();
  }

  private show(panel: string): void {
    this.active = panel;
    for (const tab of this.tabs) {
      const isOpen = panelOf(tab) === panel;
      tab.setAttribute('aria-selected', String(isOpen));
      tab.tabIndex = isOpen ? 0 : -1;
      document.getElementById(panelOf(tab))!.hidden = !isOpen;
    }
  }
}

function panelOf(tab: HTMLElement): string {
  return tab.getAttribute('aria-controls')!;
}
