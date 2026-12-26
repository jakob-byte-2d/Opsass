import { CONFIG } from '../sim/config';
import { intercept, type Intercept } from '../sim/codes';
import type { Point } from '../sim/geometry';
import { cellCorner, cellOf, type Cell } from '../sim/grid';
import { heatSources, infraredCourse } from '../sim/infrared';
import { canJam } from '../sim/jammer';
import { canLaunch } from '../sim/missiles';
import type { MarkKind } from '../sim/marks';
import { heardAt } from '../sim/radar';
import { radioClues, radioStrength } from '../sim/radio';
import { knownThreats } from '../sim/threats';
import { allDepotsFound, scouted, sights, type Clue, type World, type WorldEvent } from '../sim/world';
import { fitCanvas } from './canvas';
import { Compass } from './compass';
import { attachDial } from './dial';
import {
  angleToFrequency,
  drawInfraredScope,
  drawDroneScope,
  drawGunScope,
  drawLauncherScope,
  drawJammerGauge,
  drawListeningScope,
  drawRadarScope,
  drawRadioDial,
  scopeRadius,
} from './drawScope';
import {
  formatAge,
  formatCell,
  formatClock,
  formatCourse,
  formatFrequency,
  formatHeat,
  formatKnots,
  formatOffset,
  formatPlace,
  formatShare,
} from './format';
import { SpeedLever } from './lever';
import { attachRepeat } from './repeat';
import { Tabs } from './tabs';
import { ValueSlider } from './valueSlider';

const NOTICE_MS = 5000;
/** Så mange peilinger får plass i lista. */
const LISTED_BEARINGS = 3;
/** Lampa lyser til to radarrunder er gått uten signal. */
const SIGNAL_FRESH = (2 * 360) / CONFIG.radar.degreesPerSecond;

export interface ViewState {
  timeScale: number;
  showOldBearings: boolean;
  selectedMark: number | null;
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Mangler #${id} i index.html`);
  return element as T;
}

export interface HudActions {
  onCourse: (degrees: number) => void;
  onNudge: (degrees: number) => void;
  onSpeed: (knots: number) => void;
  onTimeScale: (scale: number) => void;
  onRadar: () => void;
  onReach: (miles: number) => void;
  /** Slår sektoren av eller på. */
  onSector: () => void;
  onSectorCourse: (degrees: number) => void;
  onSectorCourseBy: (degrees: number) => void;
  /** Et trykk på radarskjermen, i nautiske mil fra skipet. */
  onMarkEcho: (offset: Point) => void;
  onMarkScouted: () => void;
  onMarkKind: (kind: MarkKind) => void;
  onMarkRemove: () => void;
  onMarkClose: () => void;
  onToggleBearings: () => void;
  onTune: (frequency: number) => void;
  /** Endrer frekvensen med et antall trinn. */
  onTuneSteps: (steps: number) => void;
  onAim: (degrees: number) => void;
  /** Dreier infrarødt fra der det peker nå. */
  onAimBy: (degrees: number) => void;
  onMissileCourse: (degrees: number) => void;
  onMissileCourseBy: (degrees: number) => void;
  onSeekDistance: (miles: number) => void;
  onLaunch: () => void;
  onFreeFire: (on: boolean) => void;
  onDroneCourse: (degrees: number) => void;
  onDroneCourseBy: (degrees: number) => void;
  onDroneDistance: (miles: number) => void;
  onSendDrone: () => void;
  onRecallDrones: () => void;
  onDecoy: () => void;
  onJammer: () => void;
  onRestart: () => void;
  /** Et panel er byttet, og må tegnes. */
  onTab: () => void;
}

export class Hud {
  private readonly heading = byId('heading');
  private readonly speed = byId('speed');
  private readonly clock = byId('clock');
  private readonly ordered = byId('ordered');
  private readonly hint = byId('hint');
  private readonly notice = byId('notice');
  private readonly restart = byId('restart');
  private readonly radarLamp = byId('radar-lamp');
  private readonly radarStatus = byId('radar-status');
  private readonly radarToggle = byId('radar-toggle');
  private readonly radarSearch = byId('radar-search');
  private readonly sectorToggle = byId('sector-toggle');
  private readonly reachSlider: ValueSlider;
  private readonly scope = byId<HTMLCanvasElement>('scope');
  private readonly scopeCtx = this.scope.getContext('2d')!;
  private readonly listeningLamp = byId('listening-lamp');
  private readonly listeningStatus = byId('listening-status');
  private readonly bearingsToggle = byId('bearings-toggle');
  private readonly bearingList = byId('bearings');
  private readonly listeningScope = byId<HTMLCanvasElement>('listening-scope');
  private readonly listeningCtx = this.listeningScope.getContext('2d')!;
  private readonly radioLamp = byId('radio-lamp');
  private readonly radioStatus = byId('radio-status');
  private readonly radioDial = byId<HTMLCanvasElement>('radio-dial');
  private readonly radioCtx = this.radioDial.getContext('2d')!;
  private readonly clueList = byId('clues');
  private readonly infraredLamp = byId('infrared-lamp');
  private readonly infraredStatus = byId('infrared-status');
  private readonly infraredScope = byId<HTMLCanvasElement>('infrared-scope');
  private readonly infraredCtx = this.infraredScope.getContext('2d')!;
  private readonly heatList = byId('heat');
  private readonly missilesLamp = byId('missiles-lamp');
  private readonly launcherStatus = byId('launcher-status');
  private readonly launcherAim = byId('launcher-aim');
  private readonly launcherScope = byId<HTMLCanvasElement>('launcher-scope');
  private readonly launcherCtx = this.launcherScope.getContext('2d')!;
  private readonly launchButton = byId<HTMLButtonElement>('launch');
  private readonly gunStatus = byId('gun-status');
  private readonly gunAim = byId('gun-aim');
  private readonly gunTarget = byId('gun-target');
  private readonly gunScope = byId<HTMLCanvasElement>('gun-scope');
  private readonly gunCtx = this.gunScope.getContext('2d')!;
  private readonly fireButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-fire]'),
  ];
  private readonly dronesLamp = byId('drones-lamp');
  private readonly droneStatus = byId('drone-status');
  private readonly droneAim = byId('drone-aim');
  private readonly scoutedList = byId('scouted');
  private readonly droneScope = byId<HTMLCanvasElement>('drone-scope');
  private readonly droneCtx = this.droneScope.getContext('2d')!;
  private readonly sendButton = byId<HTMLButtonElement>('send-drone');
  private readonly recallButton = byId<HTMLButtonElement>('recall-drones');
  private readonly decoyButton = byId<HTMLButtonElement>('decoy');
  private readonly jammerLamp = byId('jammer-lamp');
  private readonly jammerStatus = byId('jammer-status');
  private readonly jammerEffect = byId('jammer-effect');
  private readonly jammerScope = byId<HTMLCanvasElement>('jammer-scope');
  private readonly jammerCtx = this.jammerScope.getContext('2d')!;
  private readonly jammerToggle = byId<HTMLButtonElement>('jammer-toggle');
  private readonly hull = byId('hull');
  private readonly seekSlider: ValueSlider;
  private readonly droneSlider: ValueSlider;
  private readonly markScouted = byId('mark-scouted');
  private readonly markMenu = byId('mark-menu');
  private readonly markButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-mark]'),
  ];
  private readonly tabs: Tabs;
  private noticeTimer = 0;
  private readonly compass: Compass;
  private readonly lever: SpeedLever;
  private readonly timeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-time]')];

  constructor(actions: HudActions) {
    this.tabs = new Tabs(byId('tabs'), actions.onTab);
    attachDial(
      this.radioDial,
      (angle) => actions.onTune(angleToFrequency(angle)),
      actions.onTuneSteps,
    );
    attachDial(this.launcherScope, actions.onMissileCourse, actions.onMissileCourseBy);
    for (const button of this.fireButtons) {
      button.addEventListener('click', () => actions.onFreeFire(button.dataset.fire === 'free'));
    }
    attachDial(this.droneScope, actions.onDroneCourse, actions.onDroneCourseBy);
    this.sendButton.addEventListener('click', actions.onSendDrone);
    this.recallButton.addEventListener('click', actions.onRecallDrones);
    this.decoyButton.addEventListener('click', actions.onDecoy);
    this.jammerToggle.addEventListener('click', actions.onJammer);
    const { missiles, drones } = CONFIG;
    this.seekSlider = new ValueSlider(
      byId('seek-distance'),
      {
        min: missiles.minSeekFrom,
        max: missiles.maxSeekFrom,
        step: missiles.seekStep,
        unit: 'nautiske mil',
      },
      actions.onSeekDistance,
    );
    this.droneSlider = new ValueSlider(
      byId('drone-distance'),
      {
        min: drones.minDistance,
        max: drones.maxDistance,
        step: drones.distanceStep,
        unit: 'nautiske mil',
      },
      actions.onDroneDistance,
    );
    const { minRange, range } = CONFIG.radar;
    this.reachSlider = new ValueSlider(
      byId('radar-reach'),
      { min: minRange, max: range, step: 1, unit: 'nautiske mil' },
      actions.onReach,
    );
    attachDial(this.scope, actions.onSectorCourse, actions.onSectorCourseBy, (offset) => {
      const milesPerPixel = CONFIG.radar.range / scopeRadius(this.scope.clientWidth);
      actions.onMarkEcho({ x: offset.x * milesPerPixel, y: offset.y * milesPerPixel });
    });
    this.markScouted.addEventListener('click', actions.onMarkScouted);
    for (const button of this.markButtons) {
      button.addEventListener('click', () => actions.onMarkKind(button.dataset.mark as MarkKind));
    }
    byId('mark-remove').addEventListener('click', actions.onMarkRemove);
    byId('mark-close').addEventListener('click', actions.onMarkClose);
    this.sectorToggle.addEventListener('click', actions.onSector);
    this.launchButton.addEventListener('click', actions.onLaunch);
    attachDial(this.infraredScope, actions.onAim, actions.onAimBy);
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-tune]')) {
      button.addEventListener('click', () => actions.onTuneSteps(Number(button.dataset.tune)));
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-aim]')) {
      button.addEventListener('click', () => actions.onAimBy(Number(button.dataset.aim)));
    }
    this.radarToggle.addEventListener('click', actions.onRadar);
    this.bearingsToggle.addEventListener('click', actions.onToggleBearings);
    this.restart.addEventListener('click', actions.onRestart);
    this.compass = new Compass(byId('compass'), actions.onCourse);
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-nudge]')) {
      attachRepeat(button, () => actions.onNudge(Number(button.dataset.nudge)));
    }
    this.lever = new SpeedLever(byId('lever'), actions.onSpeed);
    for (const button of this.timeButtons) {
      button.addEventListener('click', () => actions.onTimeScale(Number(button.dataset.time)));
    }
  }

  /** Id-en til panelet som er oppe. */
  get openPanel(): string {
    return this.tabs.active;
  }

  update(world: World, { timeScale, showOldBearings, selectedMark }: ViewState): void {
    const { vessel } = world;
    this.heading.textContent = formatCourse(vessel.heading);
    this.speed.textContent = formatKnots(vessel.speed);
    this.clock.textContent = formatClock(world.time);
    this.ordered.textContent = formatCourse(vessel.orderedCourse);
    this.compass.update(vessel.orderedCourse, vessel.heading);
    const underway = vessel.orderedSpeed > 0 || vessel.speed > 0;
    // Hintet gjelder Styring, og ville dekket siktet i de andre fanene.
    this.hint.hidden = underway || this.openPanel !== 'panel-helm' || !this.notice.hidden;
    this.restart.hidden = !world.defeat && !allDepotsFound(world);
    const mark = world.marks.find((m) => m.id === selectedMark);
    this.markMenu.hidden = !mark;
    for (const button of this.markButtons) press(button, button.dataset.mark === mark?.kind);
    this.updateRadar(world);
    this.updateListening(world, showOldBearings);
    this.updateRadio(world);
    this.updateInfrared(world);
    this.updateLauncher(world);
    this.updateGuns(world);
    this.updateDrones(world);
    this.updateDefence(world);
    this.updateJammer(world);
    this.lever.update(vessel);
    for (const button of this.timeButtons) {
      press(button, Number(button.dataset.time) === timeScale);
    }
  }

  private updateRadar(world: World): void {
    const { on, reach, sector } = world.radar;
    this.radarLamp.hidden = !on;
    // Skjult panel har ingen størrelse, og trenger ikke tegnes.
    if (this.scope.clientWidth === 0) return;
    this.radarToggle.textContent = on ? 'Slå av' : 'Slå på';
    press(this.radarToggle, on);
    press(this.sectorToggle, sector.on);
    this.reachSlider.update(reach);
    this.scope.setAttribute('aria-valuenow', String(sector.course));
    this.scope.setAttribute('aria-valuetext', formatCourse(sector.course));
    this.radarStatus.textContent = !on
      ? 'Av.'
      : world.jammer.on
        ? 'Blindet av jammeren.'
        : `På. Høres på ${heardAt(reach)} nm.`;
    this.radarSearch.textContent =
      `Rekker ${reach} nm\n` +
      (sector.on ? `Søker mot ${formatCourse(sector.course)}\n` : '') +
      'Trykk for å merke';
    fitCanvas(this.scope, this.scopeCtx);
    drawRadarScope(this.scopeCtx, this.scope.clientWidth, world);
  }

  private updateListening(world: World, showOldBearings: boolean): void {
    const { bearings } = world;
    const last = bearings.at(-1);
    const hearing = last !== undefined && world.time - last.time <= SIGNAL_FRESH;
    this.listeningLamp.hidden = !hearing;
    if (this.listeningScope.clientWidth === 0) return;
    this.listeningStatus.textContent = hearing
      ? 'Hører en fremmed radar. Avstanden er ukjent.'
      : 'Lytter. Ingen radar å høre nå.';
    this.bearingsToggle.textContent = showOldBearings ? 'Skjul gamle' : 'Vis gamle';
    press(this.bearingsToggle, showOldBearings);
    this.bearingList.replaceChildren(
      ...bearings
        .slice(-LISTED_BEARINGS)
        .reverse()
        .map((b) => row(formatCourse(b.course), formatAge(world.time - b.time))),
    );
    fitCanvas(this.listeningScope, this.listeningCtx);
    drawListeningScope(this.listeningCtx, this.listeningScope.clientWidth, world, showOldBearings);
  }

  private updateRadio(world: World): void {
    const strength = radioStrength(world);
    this.radioLamp.hidden = strength < 1;
    if (this.radioDial.clientWidth === 0) return;
    const { frequency } = world.radio;
    this.radioDial.setAttribute('aria-valuenow', String(frequency / 1000));
    this.radioDial.setAttribute('aria-valuetext', `${formatFrequency(frequency)} MHz`);
    if (strength === 1) this.radioStatus.textContent = 'Klart signal. Vent på meldingen.';
    else if (strength > 0) this.radioStatus.textContent = 'Svakt signal. Senderen er nær.';
    else this.radioStatus.textContent = 'Bare støy. Drei for å søke.';
    const here = world.vessel.position;
    const own = cellOf(here);
    this.radioStatus.textContent += `\nDu er i ${formatCell(own.column, own.row)}.`;
    const message = intercept(world);
    this.clueList.replaceChildren(
      ...radioClues(world).map((clue) =>
        row(
          `${formatFrequency(clue.frequency)} MHz`,
          `Depot i ${formatCell(clue.column, clue.row)}`,
          clue.column === null || clue.row === null
            ? ''
            : formatPlace(here, cellCenter({ column: clue.column, row: clue.row })),
        ),
      ),
      ...(message ? [
            row(
              `${formatFrequency(message.frequency)} MHz`,
              readIntercept(message),
              message.position ? formatPlace(here, cellCenter(message.position)) : '',
              message.position ? formatAge(world.time - message.time) : '',
            ),
          ] : []),
    );
    fitCanvas(this.radioDial, this.radioCtx);
    drawRadioDial(this.radioCtx, this.radioDial.clientWidth, world);
  }

  private updateInfrared(world: World): void {
    const sources = heatSources(world);
    this.infraredLamp.hidden = sources.length === 0;
    if (this.infraredScope.clientWidth === 0) return;
    const course = infraredCourse(world);
    this.infraredScope.setAttribute('aria-valuenow', String(Math.round(course)));
    this.infraredScope.setAttribute('aria-valuetext', formatCourse(course));
    this.infraredStatus.textContent =
      `Ser mot ${formatCourse(course)}, ${formatOffset(world.infrared.offset)}.` + (sources.length === 0 ? ' Ingen varme.' : '');
    this.heatList.replaceChildren(
      ...sources.map((s) => row(formatCourse(s.course), formatHeat(s.strength))),
    );
    fitCanvas(this.infraredScope, this.infraredCtx);
    drawInfraredScope(this.infraredCtx, this.infraredScope.clientWidth, world);
  }

  private updateLauncher(world: World): void {
    const { stock, course, seekFrom } = world.launcher;
    const flying = world.missiles.length;
    this.missilesLamp.hidden = flying === 0;
    if (this.launcherScope.clientWidth === 0) return;
    this.launcherScope.setAttribute('aria-valuenow', String(course));
    this.launcherScope.setAttribute('aria-valuetext', formatCourse(course));
    this.launcherStatus.textContent =
      `${stock} ${stock === 1 ? 'missil' : 'missiler'} igjen` + (flying > 0 ? `, ${flying} i luften` : '');
    this.launcherAim.textContent = `Retning ${formatCourse(course)}\nSøker fra ${seekFrom} nm`;
    this.seekSlider.update(seekFrom);
    this.launchButton.disabled = !canLaunch(world);
    fitCanvas(this.launcherScope, this.launcherCtx);
    drawLauncherScope(this.launcherCtx, this.launcherScope.clientWidth, world);
  }

  private updateGuns(world: World): void {
    if (this.gunScope.clientWidth === 0) return;
    const { stock, freeFire, readyAt } = world.guns;
    this.gunStatus.textContent =
      `${stock} ${stock === 1 ? 'salve' : 'salver'} igjen` +
      (stock > 0 && world.time < readyAt ? '. Lader.' : '');
    this.gunAim.textContent =
      stock === 0
        ? 'Et depot gir flere.'
        : freeFire
          ? `Skyter selv på skip innen ${CONFIG.guns.range} nm.`
          : 'Skyter ikke.';
    this.gunTarget.replaceChildren(
      ...sights(world)
        .filter((s) => s.kind === 'vessel')
        .map((s) => row(`Skip ${s.number}`, formatPlace(world.vessel.position, s.position))),
    );
    for (const button of this.fireButtons) {
      press(button, (button.dataset.fire === 'free') === freeFire);
    }
    fitCanvas(this.gunScope, this.gunCtx);
    drawGunScope(this.gunCtx, this.gunScope.clientWidth, world);
  }

  private updateDrones(world: World): void {
    const { ready, course, distance: miles, out } = world.hangar;
    this.dronesLamp.hidden = out.length === 0;
    if (this.droneScope.clientWidth === 0) return;
    this.droneScope.setAttribute('aria-valuenow', String(course));
    this.droneScope.setAttribute('aria-valuetext', formatCourse(course));
    this.droneStatus.textContent = `${ready} klar` + (out.length > 0 ? `, ${out.length} ute` : '');
    this.droneAim.textContent = `Retning ${formatCourse(course)}\nFlyr ${miles} nm ut`;
    this.droneSlider.update(miles);
    // Det dronene har sett, kan ligge langt utenfor skjermen.
    const found = scouted(world);
    this.scoutedList.replaceChildren(
      ...found.map((s) =>
        row(
          s.kind === 'depot' ? `Depot ${s.number}` : `Skip ${s.number}`,
          formatPlace(world.vessel.position, s.position),
        ),
      ),
    );
    this.markScouted.hidden = found.length === 0;
    this.sendButton.disabled = ready === 0 || world.defeat !== null;
    this.recallButton.disabled = out.every((drone) => drone.phase === 'home');
    fitCanvas(this.droneScope, this.droneCtx);
    drawDroneScope(this.droneCtx, this.droneScope.clientWidth, world);
  }

  /** Narremålet ligger på kartet, så det er ett trykk unna uansett fane. */
  private updateDefence(world: World): void {
    const { stock } = world.decoys;
    this.hull.textContent = formatShare(world.hull / CONFIG.hull.full);
    this.hull.classList.toggle('warning', world.damaged);
    this.decoyButton.hidden = knownThreats(world).length === 0 || world.defeat !== null;
    this.decoyButton.disabled = stock === 0;
    this.decoyButton.textContent =
      stock === 0 ? 'Ingen narremål igjen' : `Slipp narremål (${stock} igjen)`;
  }

  private updateJammer(world: World): void {
    const { on, charge } = world.jammer;
    const { range, exposureRange, runSeconds } = CONFIG.jammer;
    this.jammerLamp.hidden = !on;
    if (this.jammerScope.clientWidth === 0) return;
    const left = Math.ceil((charge * runSeconds) / 60);
    this.jammerStatus.textContent = on
      ? `Støy på. Holder i ${left} min.`
      : `Av. Rekker til ${left} min.`;
    this.jammerEffect.textContent =
      `Blinder radar og missiler innen ${range} nm, også egen radar. Høres på ${exposureRange} nm.`;
    this.jammerToggle.textContent = on ? 'Slå av jammer' : 'Slå på jammer';
    this.jammerToggle.disabled = !on && !canJam(world);
    press(this.jammerToggle, on);
    fitCanvas(this.jammerScope, this.jammerCtx);
    drawJammerGauge(this.jammerCtx, this.jammerScope.clientWidth, world);
  }

  announce(event: WorldEvent, world: World): void {
    this.notice.textContent = describe(event, world);
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    // Når spillet er over, blir forklaringen stående.
    if (world.defeat) return;
    this.noticeTimer = window.setTimeout(() => this.clearNotice(), NOTICE_MS);
  }

  clearNotice(): void {
    this.notice.hidden = true;
  }
}

/** Den siste kodede meldingen, så langt nøklene rekker. */
function readIntercept({ cipher, position, target }: Intercept): string {
  if (!position) return `Kode: ${cipher}`;
  const from = `Skip i ${formatCell(position.column, position.row)}`;
  return target ? `${from}, skal til ${formatCell(target.column, target.row)}` : from;
}

const CAUGHT_BY: Record<Clue, string> = {
  heard: 'Det hørte radaren din.',
  seen: 'Det fikk øye på deg.',
  missile: 'Det fulgte missilet tilbake til deg.',
  drone: 'Det fant dronen din først.',
  jammer: 'Det hørte jammeren din.',
};

function describe(event: WorldEvent, world: World): string {
  switch (event.type) {
    case 'signal':
      return `Fremmed radar i retning ${formatCourse(event.course)}`;
    case 'sighted':
      return 'Et fremmed skip er på synsavstand. Kom deg unna eller skyt.';
    case 'discovered':
      return event.remaining === 0
        ? 'Alle depotene er funnet.'
        : `Depot ${event.number} er funnet. Du fikk ett missil, ${CONFIG.guns.depotStock} salver og en kodenøkkel. ${event.remaining} igjen.`;
    case 'message':
      return `Melding på ${formatFrequency(event.frequency)} MHz: depot i ${formatCell(event.column, event.row)}`;
    case 'heat':
      return `Varmekilde i retning ${formatCourse(event.course)}`;
    case 'caught':
      return `Et fremmed skip tok deg igjen. ${CAUGHT_BY[world.defeat as Clue]}`;
    case 'shotDown':
      return 'Skipet ditt er skutt ned.';
    case 'jammerEmpty':
      return 'Jammeren er tom og lader.';
    case 'intercepted': {
      const message = intercept(world);
      if (!message) return '';
      return message.position
        ? `Kodet melding: ${readIntercept(message)}`
        : 'Kodet melding fra et fremmed skip. Et depot kan gi deg nøkkelen.';
    }
    case 'incoming':
      return `Missil på vei fra ${formatCourse(event.course)}. Tiden står stille mens du velger.`;
    case 'evaded':
      return 'Missilet bommet på deg.';
    case 'struck':
      return `Skipet ditt er truffet av ${event.hits} ${event.hits === 1 ? 'granat' : 'granater'}.${world.damaged ? ` Det går høyst ${CONFIG.threats.damagedSpeed} knop.` : ''}`;
    case 'damaged':
      return `Skipet er skadet og går høyst ${CONFIG.threats.damagedSpeed} knop. Et nytt depot reparerer det.`;
    case 'repaired':
      return 'Skipet er reparert.';
    case 'scouted':
      return event.kind === 'depot'
        ? `Dronen ser et depot. Retningen står i Droner. Fly dit for å finne det.`
        : 'Dronen ser et fremmed skip.';
    case 'droneHome':
      return 'Dronen er om bord igjen.';
    case 'droneLost':
      return 'Dronen er skutt ned.';
    case 'locked':
      return 'Missilet har låst på et mål.';
    case 'hit':
      return 'Treff. Det fremmede skipet er ødelagt.';
    case 'salvo':
      return event.hits === 0 ? 'Salven bommet.' : `${event.hits} treff på det fremmede skipet.`;
    case 'missed':
      return 'Missilet fant ikke noe mål.';
  }
}

function row(title: string, ...details: string[]): HTMLElement {
  const item = document.createElement('li');
  const name = document.createElement('b');
  name.textContent = title;
  item.append(name, details.filter(Boolean).join(', '));
  return item;
}

function cellCenter(cell: Cell): Point {
  const corner = cellCorner(cell);
  const half = CONFIG.grid.cellSize / 2;
  return { x: corner.x + half, y: corner.y + half };
}

function press(button: HTMLElement, pressed: boolean): void {
  button.setAttribute('aria-pressed', String(pressed));
}
