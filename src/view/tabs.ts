/** Faner etter vanlig mønster: trykk eller piltaster bytter, og bare ett panel vises. */
export class Tabs {
  private readonly tabs: HTMLElement[];
  /** Id-en til panelet som vises. */
  active = '';

  constructor(
    list: HTMLElement,
    private readonly onChange: () => void,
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
    this.show(panelOf(this.tabs[0]));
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

/** Valget øverst i et panel, som Radar eller Infrarødt. Bare kontrollene for det valgte vises. */
export class Choice<T extends string> {
  constructor(
    private readonly options: readonly T[],
    public chosen: T,
    onChange: () => void,
  ) {
    for (const option of options) {
      document.getElementById(`choose-${option}`)!.addEventListener('click', () => {
        this.show(option);
        onChange();
      });
    }
    this.show(chosen);
  }

  private show(chosen: T): void {
    this.chosen = chosen;
    for (const option of this.options) {
      const isChosen = option === chosen;
      document.getElementById(`choose-${option}`)!.setAttribute('aria-pressed', String(isChosen));
      document.getElementById(`mode-${option}`)!.hidden = !isChosen;
    }
  }
}
