import { CONFIG } from '../sim/config';
import { cellOf, type Cell } from '../sim/grid';
import { heatSources } from '../sim/infrared';
import { canLaunch } from '../sim/missiles';
import type { MarkKind } from '../sim/marks';
import { heardAt } from '../sim/radar';
import { knownThreats } from '../sim/threats';
import { has, type Upgrade } from '../sim/upgrades';
import { afloat, isOver, type World, type WorldEvent } from '../sim/world';
import { CourseTape } from './courseTape';
import { Gauge } from './gauge';
import {
  formatCell,
  formatClock,
  formatCourse,
  formatKnots,
  formatShare,
} from './format';
import { SpeedLever } from './lever';
import { PALETTE } from './palette';
import { contactText, RadioPanel } from './radioPanel';
import { RangeSlider } from './rangeSlider';
import { Tabs } from './tabs';
import { STEERING, type Tab, type Tool } from './tools';

const NOTICE_MS = 5000;
/** Disse blir stående hele tiden, selv om et rutinevarsel kommer rett etter. */
const KEPT: ReadonlySet<WorldEvent['type']> = new Set<WorldEvent['type']>(['docked', 'located', 'aboard', 'droneDetected']);
const ROUTINE: ReadonlySet<WorldEvent['type']> = new Set<WorldEvent['type']>(['signal', 'contact', 'heat', 'intercepted', 'droneHome', 'droneLost', 'salvo']);
/** Lampa lyser til to radarrunder er gått uten signal. */
const SIGNAL_FRESH = (2 * 360) / CONFIG.radar.degreesPerSecond;

export interface ViewState {
  timeScale: number;
  selectedMark: number | null;
}

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Mangler #${id} i index.html`);
  return element as T;
}

export interface HudActions {
  /** Gradeskiva er dreid. Den gjelder skipet, eller verktøyet den er koblet til. */
  onTurn: (degrees: number) => void;
  /** Skiva er dratt opp eller ned, og velger avstanden til verktøyet den er koblet til. */
  onStretch: (miles: number) => void;
  onSpeed: (knots: number) => void;
  onTimeScale: (scale: number) => void;
  onRadar: () => void;
  onReach: (miles: number) => void;
  /** Velger mellom sektor og hele runden. */
  onSector: (on: boolean) => void;
  /** Gradeskiva er koblet til et verktøy, eller til skipet når det er null. */
  onCouple: (tool: Tool | null) => void;
  onMarkKind: (kind: MarkKind) => void;
  onMarkRemove: () => void;
  onMarkClose: () => void;
  onTune: (frequency: number) => void;
  /** Viser ruta en melding på radioen gjelder. */
  onShowCell: (cell: Cell) => void;
  onLaunch: () => void;
  onFreeFire: (on: boolean) => void;
  onSendDrone: () => void;
  onRecallDrones: () => void;
  onDecoy: () => void;
  onRestart: () => void;
  /** Et varsel har stått lenge nok, og topplinja må tegnes på nytt. */
  onNoticeEnd: () => void;
  /** En fane er åpnet. */
  onTab: () => void;
}

export class Hud {
  private readonly speed = new Gauge(byId('speed'));
  private readonly clock = byId('clock');
  /** Topplinja viser ett av disse om gangen: et varsel, det første hintet eller siste radiomelding. */
  private readonly messages = byId('messages');
  private readonly notice = byId('notice');
  private readonly hint = byId('hint');
  private readonly radioMessage = byId('radio-message');
  private readonly restart = byId('restart');
  private readonly map = byId('map').parentElement!;
  private readonly resume = byId('resume');
  private readonly radarStatus = byId('radar-status');
  private readonly radarSwitch = byId('radar-switch');
  private readonly sectorSwitch = byId('sector-switch');
  private readonly reachSlider: RangeSlider;
  private readonly listeningStatus = byId('listening-status');
  private readonly sensorsLamp = byId('sensors-lamp');
  private readonly radio: RadioPanel;
  private readonly infraredStatus = byId('infrared-status');
  private readonly weaponsLamp = byId('weapons-lamp');
  private readonly launcherName = byId('launcher-name');
  private readonly launcherStatus = byId('launcher-status');
  private readonly launchButton = byId<HTMLButtonElement>('launch');
  private readonly gunName = byId('gun-name');
  private readonly gunStatus = byId('gun-status');
  private readonly fireSwitch = byId('fire-switch');
  private readonly droneName = byId('drone-name');
  private readonly droneStatus = byId('drone-status');
  private readonly droneTrips = byId('drone-trips');
  private readonly sendButton = byId<HTMLButtonElement>('send-drone');
  private readonly recallButton = byId<HTMLButtonElement>('recall-drones');
  private readonly decoyButton = byId<HTMLButtonElement>('decoy');
  private readonly hull = new Gauge(byId('hull'));
  private readonly markMenu = byId('mark-menu');
  private readonly markButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-mark]'),
  ];
  private readonly tabs: Tabs;
  /** Verktøyet gradeskiva er koblet til, eller null når den styrer skipet. */
  coupled: Tool | null = null;
  private readonly courseButton = byId('couple-course');
  private readonly coupleButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-couple]'),
  ];
  /** Radene i panelene, og oppgraderingen hver av dem trenger. */
  private readonly fittings = [...document.querySelectorAll<HTMLElement>('[data-system]')].map(
    (row) => ({ row, upgrade: row.dataset.system as Upgrade }),
  );
  private noticeTimer = 0;
  private isUrgent = false;
  /** Varselet som vises, er noe spilleren må få med seg. */
  private isKept = false;
  /** Det nyeste rutinevarselet som kom imens. */
  private waiting: string | null = null;
  private readonly onNoticeEnd: () => void;
  private readonly tape: CourseTape;
  private readonly lever: SpeedLever;
  private readonly timeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-time]')];

  constructor(actions: HudActions) {
    this.tabs = new Tabs(byId('tabs'), actions.onTab, 'panel-radio');
    this.onNoticeEnd = actions.onNoticeEnd;
    this.radio = new RadioPanel({
      onTune: actions.onTune,
      onShow: actions.onShowCell,
      onOpen: () => this.tabs.open('panel-radio'),
    });
    this.resume.addEventListener('click', () => actions.onTimeScale(1));
    const couple = (tool: Tool | null) => {
      this.coupled = tool;
      actions.onCouple(tool);
    };
    this.courseButton.addEventListener('click', () => couple(null));
    for (const button of this.coupleButtons) {
      const tool = button.dataset.couple as Tool;
      button.closest<HTMLElement>('.row')!.style.setProperty('--color', STEERING[tool].color);
      button.addEventListener('click', () => couple(this.coupled === tool ? null : tool));
    }
    this.sectorSwitch.addEventListener('click', () => {
      const on = !isOn(this.sectorSwitch);
      // Uten sektor er det ikke noe å rette.
      if (!on && this.coupled === 'radar') this.coupled = null;
      actions.onSector(on);
    });
    this.fireSwitch.addEventListener('click', () => actions.onFreeFire(!isOn(this.fireSwitch)));
    this.sendButton.addEventListener('click', actions.onSendDrone);
    this.recallButton.addEventListener('click', actions.onRecallDrones);
    this.decoyButton.addEventListener('click', actions.onDecoy);
    const { radar } = CONFIG;
    this.reachSlider = new RangeSlider(byId('radar-reach'), {
      min: radar.minRange,
      max: radar.range,
      step: 2,
      ticks: [8, 10, 12, 14, 16, 18, 20, 22, 24],
      numbers: [8, 12, 16, 20, 24],
      below: heardAt,
      describe: (miles) => `Sees ${miles} nm, heard at ${heardAt(miles)} nm`,
      onValue: actions.onReach,
    });
    for (const button of this.markButtons) {
      button.addEventListener('click', () => actions.onMarkKind(button.dataset.mark as MarkKind));
    }
    byId('mark-remove').addEventListener('click', actions.onMarkRemove);
    byId('mark-close').addEventListener('click', actions.onMarkClose);
    this.launchButton.addEventListener('click', actions.onLaunch);
    this.radarSwitch.addEventListener('click', actions.onRadar);
    this.restart.addEventListener('click', actions.onRestart);
    this.tape = new CourseTape(byId('tape'), actions.onTurn, actions.onStretch);
    this.lever = new SpeedLever(byId('lever'), actions.onSpeed);
    for (const button of this.timeButtons) {
      button.addEventListener('click', () => actions.onTimeScale(Number(button.dataset.time)));
    }
  }

  get tab(): Tab {
    return this.tabs.active.replace('panel-', '') as Tab;
  }

  /** Skiva styrer skipet igjen, så spilleren aldri stiller et verktøy som ikke synes. */
  uncouple(): void {
    this.coupled = null;
  }

  update(world: World, { timeScale, selectedMark }: ViewState): void {
    const { vessel } = world;
    this.speed.update(vessel.speed / CONFIG.fullSpeed, formatKnots(vessel.speed));
    this.clock.textContent = formatClock(world.time);
    this.updateDial(world);
    this.updateMessages(world);
    const over = isOver(world);
    this.restart.hidden = !over;
    const paused = timeScale === 0 && !over;
    this.resume.hidden = !paused;
    this.map.classList.toggle('paused', paused);
    const mark = world.marks.find((m) => m.id === selectedMark);
    this.markMenu.hidden = !mark;
    for (const button of this.markButtons) press(button, button.dataset.mark === mark?.kind);
    // Låsene settes først, så instrumentene under kan slå av knapper i tillegg.
    for (const { row, upgrade } of this.fittings) lock(row, !has(world, upgrade));
    this.updateSensors(world);
    this.radio.update(world);
    this.updateLauncher(world);
    this.updateDrones(world);
    this.updateGuns(world);
    this.updateDefence(world);
    this.showLocks(world);
    this.lever.update(vessel);
    for (const button of this.timeButtons) {
      button.disabled = over;
      press(button, Number(button.dataset.time) === timeScale);
    }
  }

  /** En låst rad sier hvor depotet med systemet er. */
  private showLocks(world: World): void {
    for (const { row, upgrade } of this.fittings) {
      const status = row.querySelector('.name span');
      const depot = world.depots.find((d) => d.upgrade === upgrade);
      if (!status || !depot || has(world, upgrade)) continue;
      status.textContent = `At ${formatCell(cellOf(depot.position))}`;
    }
  }

  /** Navnet og fargen på skiva og lampene viser hva den er koblet til. */
  private updateDial(world: World): void {
    const { orderedCourse, heading } = world.vessel;
    const { coupled } = this;
    const coupling = coupled
      ? {
          name: STEERING[coupled].name,
          color: STEERING[coupled].color,
          course: STEERING[coupled].course(world),
          distance: STEERING[coupled].distance?.(world) ?? null,
        }
      : { name: 'Course', color: PALETTE.courseOnDark, course: orderedCourse, distance: null };
    this.tape.update(coupling, heading);
    press(this.courseButton, coupled === null);
    for (const button of this.coupleButtons) press(button, button.dataset.couple === coupled);
  }

  private updateSensors(world: World): void {
    const { on, reach, sector } = world.radar;
    this.radarStatus.textContent = sector.on ? formatCourse(STEERING.radar.course(world)) : '360°';
    flip(this.radarSwitch, on);
    flip(this.sectorSwitch, sector.on);
    this.reachSlider.update(reach);

    const heat = heatSources(world).length > 0;
    this.infraredStatus.textContent =
      formatCourse(STEERING.infrared.course(world)) + (heat ? ', heat seen' : '');

    const last = world.bearings.at(-1);
    const hears = last !== undefined && world.time - last.time <= SIGNAL_FRESH;
    this.listeningStatus.textContent = hears ? `Radar at ${formatCourse(last.course)}` : 'Quiet';
    this.sensorsLamp.hidden = !on && !heat && !hears;
  }

  private updateLauncher(world: World): void {
    const { stock, seekFrom } = world.launcher;
    this.launcherName.textContent = `Missile ×${stock}`;
    this.launcherStatus.textContent = `${formatCourse(STEERING.missile.course(world))}, seeks at ${seekFrom} nm`;
    this.launchButton.disabled = !canLaunch(world);
  }

  private updateGuns(world: World): void {
    const { stock, freeFire, readyAt } = world.guns;
    this.gunName.textContent = `Guns ×${stock}`;
    this.gunStatus.textContent =
      stock === 0 ? 'Out of ammo' : world.time < readyAt ? 'Loading' : 'Ready';
    flip(this.fireSwitch, freeFire);
  }

  private updateDrones(world: World): void {
    const { ready, distance: miles, out } = world.hangar;
    this.weaponsLamp.hidden = out.length === 0 && world.missiles.length === 0;
    this.droneName.textContent = `Drone ×${ready}`;
    this.droneStatus.textContent = `${formatCourse(STEERING.drone.course(world))}, flies ${miles} nm`;
    this.sendButton.disabled = ready === 0 || isOver(world);
    this.droneTrips.hidden = out.length > 0;
    this.recallButton.hidden = out.length === 0;
    this.recallButton.disabled = out.every((drone) => drone.phase === 'home');
  }

  /** Narremålet ligger på kartet, så det er ett trykk unna uansett fane. */
  private updateDefence(world: World): void {
    const { stock } = world.decoys;
    const hull = world.hull / world.maxHull;
    this.hull.update(hull, formatShare(hull));
    // Med sterkere skrog begynner skaden lenger ned på viseren.
    byId('hull').style.setProperty('--red', formatShare(CONFIG.hull.damagedAt / world.maxHull));
    this.decoyButton.hidden = knownThreats(world).length === 0 || isOver(world);
    this.decoyButton.disabled = stock === 0;
    this.decoyButton.textContent =
      stock === 0 ? 'No decoys left' : `Drop decoy (${stock} left)`;
  }

  private updateMessages(world: World): void {
    const { vessel } = world;
    // Et missil på vei er det viktigste, så varselet står til det er borte.
    if (this.isUrgent && knownThreats(world).length === 0) this.clearNotice();
    const underway = vessel.orderedSpeed > 0 || vessel.speed > 0;
    this.hint.hidden = !this.notice.hidden || underway || world.mission.aboardAt !== null || isOver(world);
    this.radioMessage.hidden = !this.notice.hidden || !this.hint.hidden;
    this.messages.classList.toggle('alarm', this.isUrgent);
    this.messages.classList.toggle('notice', !this.notice.hidden && !this.isUrgent);
  }

  announce(event: WorldEvent, world: World): void {
    if (event.type === 'intercepted' && event.intercept.message) {
      this.radio.flash();
      return;
    }
    // Loggen har den også, så den går ikke foran et missil.
    if ((event.type === 'contact' || event.type === 'droneDetected') && this.isUrgent) return;
    if (event.type === 'caught' || event.type === 'shotDown') return;
    const text = describe(event, world);
    // Peilinger kommer ofte, og skal ikke viske ut at skipet nettopp fikk et nytt system.
    if (this.isKept && ROUTINE.has(event.type)) {
      this.waiting = text;
      return;
    }
    this.show(text);
    this.isKept = KEPT.has(event.type);
    this.isUrgent = event.type === 'incoming';
    if (this.isUrgent) clearTimeout(this.noticeTimer);
  }

  private show(text: string): void {
    this.waiting = null;
    this.notice.textContent = text;
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => {
      this.isKept = false;
      if (this.waiting === null) this.onNoticeEnd();
      else this.show(this.waiting);
    }, NOTICE_MS);
  }

  clearNotice(): void {
    clearTimeout(this.noticeTimer);
    this.isUrgent = this.isKept = false;
    this.waiting = null;
    this.notice.hidden = true;
  }
}

/** Hva spilleren får vite ved et nytt depot. */
const FITTED: Record<Upgrade, string> = {
  listening: 'Listening gear fitted. You also got the key to the enemy code.',
  infrared: 'Infrared fitted. It spots heat without giving you away.',
  radar: 'Radar fitted. It sees far, but it can be heard.',
  missile: `${CONFIG.missiles.startStock} missiles loaded.`,
  drone: `${CONFIG.drones.count} drones on board.`,
  guns: `Guns fitted, with ${CONFIG.guns.startStock} salvos.`,
  hull: `Armour fitted. You also got ${CONFIG.hull.decoys} decoys.`,
};

/** Disse vises på sluttskjermen. */
type Silent = 'caught' | 'shotDown';

function describe(event: Exclude<WorldEvent, { type: Silent }>, world: World): string {
  switch (event.type) {
    case 'contact':
      return contactText(event.cell);
    case 'signal':
      return `Enemy radar at ${formatCourse(event.course)}`;
    case 'tracked':
      return `A radar station at ${formatCourse(event.course)} has spotted you.${afloat(world).length > 0 ? ' An enemy ship is coming.' : ''}`;
    case 'uncovered':
      return `Enemy radar station at ${formatCell(cellOf(event.position))}. Stay outside the red circle.`;
    case 'intercepted':
      return 'You picked up a coded enemy message. The Listening depot has the key.';
    case 'sighted':
      return 'An enemy ship is very close. Get away or fight.';
    case 'docked':
      return FITTED[event.upgrade] + (event.repaired ? ' Hull repaired.' : '');
    case 'located':
      return `Soldier found at ${formatCell(cellOf(event.position))}. Go there and slow down to 20 knots.`;
    case 'tooFast':
      return 'Too fast to pick up the soldier. Slow down to 20 knots.';
    case 'aboard':
      return 'Soldier on board. Now fly back to base.';
    case 'heat':
      return `Heat source at ${formatCourse(event.course)}`;
    case 'incoming':
      return `Missile from ${formatCourse(event.course)}! Drop a decoy.`;
    case 'evaded':
      return 'The missile missed you.';
    case 'struck':
      return `Your ship was hit by ${event.hits} ${event.hits === 1 ? 'shell' : 'shells'}.${world.damaged ? ` Top speed is now ${CONFIG.threats.damagedSpeed} knots.` : ''}`;
    case 'damaged':
      return `Ship damaged. Top speed is ${CONFIG.threats.damagedSpeed} knots until you reach a new depot.`;
    case 'scouted':
      return `The drone sees an enemy ship at ${formatCell(cellOf(event.position))}.`;
    case 'droneHome':
      return 'The drone is back on board.';
    case 'droneDetected':
      return `Your drone was detected. The enemy reports it came from ${formatCourse(event.from)}.`;
    case 'droneLost':
      return 'The drone was shot down.';
    case 'locked':
      return 'The missile has locked on.';
    case 'hit':
      return 'Hit. An enemy ship is destroyed.';
    case 'salvo':
      return event.hits === 0 ? 'The salvo missed.' : `${event.hits} ${event.hits === 1 ? 'hit' : 'hits'} on the enemy ship.`;
    case 'missed':
      return 'The missile found no target.';
  }
}

/** Alt i raden er slått av til skipet har fått systemet. */
function lock(row: HTMLElement, locked: boolean): void {
  row.classList.toggle('locked', locked);
  for (const control of row.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')) {
    control.disabled = locked;
  }
}

function press(button: HTMLElement, pressed: boolean): void {
  button.setAttribute('aria-pressed', String(pressed));
}

/** Vippebryteren viser begge stillingene, og et trykk hvor som helst på den vipper den. */
function flip(rocker: HTMLElement, on: boolean): void {
  rocker.setAttribute('aria-checked', String(on));
}

function isOn(rocker: HTMLElement): boolean {
  return rocker.getAttribute('aria-checked') === 'true';
}
