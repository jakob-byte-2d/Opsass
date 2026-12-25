/** Faner etter vanlig mønster: trykk eller piltaster bytter, og bare ett panel vises. */
export class Tabs {
  private readonly tabs: HTMLElement[];
  /** Id-en til panelet som vises. */
  active = '';

  constructor(list: HTMLElement, onChange: () => void) {
    this.tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]')];
    this.tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => {
        this.select(tab);
        onChange();
      });
      tab.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step === undefined) return;
        const next = this.tabs[(i + step + this.tabs.length) % this.tabs.length];
        this.select(next);
        next.focus();
        onChange();
      });
    });
    this.select(this.tabs[0]);
  }

  private select(selected: HTMLElement): void {
    for (const tab of this.tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active) this.active = tab.getAttribute('aria-controls')!;
      document.getElementById(tab.getAttribute('aria-controls')!)!.hidden = !active;
    }
  }
}
