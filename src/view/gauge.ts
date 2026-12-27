/** En rett viser: en nål som går langs en skala. Rutene og det røde feltet tegnes i CSS. */
export class Gauge {
  private readonly needle = document.createElement('i');

  constructor(private readonly element: HTMLElement) {
    element.append(this.needle);
  }

  /** `share` er fra 0 til 1, og teksten leses opp av skjermlesere. */
  update(share: number, text: string): void {
    this.needle.style.setProperty('--share', String(Math.min(1, Math.max(0, share))));
    this.element.setAttribute('aria-valuenow', String(Math.round(share * 100)));
    this.element.setAttribute('aria-valuetext', text);
  }
}
