import { CONFIG } from '../sim/config';
import type { Point } from '../sim/geometry';
import { heatSources } from '../sim/infrared';
import { canLaunch } from '../sim/missiles';
import type { MarkKind } from '../sim/marks';
import { heardAt } from '../sim/radar';
import { operationLog } from '../sim/radio';
import { knownThreats } from '../sim/threats';
import { isOver, scouted, type World, type WorldEvent } from '../sim/world';
import { CourseTape } from './courseTape';
import {
  formatClock,
  formatCourse,
  formatKnots,
  formatOffset,
  formatShare,
} from './format';
import { SpeedLever } from './lever';
import { RadioPanel } from './radioPanel';
import { RangeSlider } from './rangeSlider';
import { Tabs } from './tabs';
import { FIRST_AIM, STEERING, type Tab, type Tool } from './tools';

const NOTICE_MS = 5000;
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
  onCourse: (degrees: number) => void;
  onSpeed: (knots: number) => void;
  onTimeScale: (scale: number) => void;
  onRadar: () => void;
  onReach: (miles: number) => void;
  /** Velger mellom sektor og hele runden. */
  onSector: (on: boolean) => void;
  /** «Sikt» er slått på for et verktøy, eller av. */
  onArm: (tool: Tool | null) => void;
  onAimAhead: (tool: Tool) => void;
  onMarkScouted: () => void;
  onMarkKind: (kind: MarkKind) => void;
  onMarkRemove: () => void;
  onMarkClose: () => void;
  onTune: (frequency: number) => void;
  /** Merker stedet en melding på radioen gjelder. */
  onMarkMessage: (position: Point, kind: MarkKind) => void;
  onSeekDistance: (miles: number) => void;
  onLaunch: () => void;
  onFreeFire: (on: boolean) => void;
  onDroneDistance: (miles: number) => void;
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
  private readonly speed = byId('speed');
  private readonly clock = byId('clock');
  /** Topplinja viser ett av disse om gangen: et varsel, det første hintet eller siste radiomelding. */
  private readonly messages = byId('messages');
  private readonly notice = byId('notice');
  private readonly hint = byId('hint');
  private readonly radioMessage = byId('radio-message');
  private readonly restart = byId('restart');
  private readonly map = byId('map').parentElement!;
  private readonly resume = byId('resume');
  private readonly tapMode = byId('tap-mode');
  private readonly ahead = byId('ahead');
  private readonly radarStatus = byId('radar-status');
  private readonly radarToggle = byId('radar-toggle');
  private readonly sectorButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-sector]'),
  ];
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
  private readonly fireButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-fire]'),
  ];
  private readonly droneName = byId('drone-name');
  private readonly droneStatus = byId('drone-status');
  private readonly droneTrips = byId('drone-trips');
  private readonly sendButton = byId<HTMLButtonElement>('send-drone');
  private readonly recallButton = byId<HTMLButtonElement>('recall-drones');
  private readonly decoyButton = byId<HTMLButtonElement>('decoy');
  private readonly hull = byId('hull');
  private readonly seekSlider: RangeSlider;
  private readonly droneSlider: RangeSlider;
  private readonly markScouted = byId('mark-scouted');
  private readonly markMenu = byId('mark-menu');
  private readonly markButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-mark]'),
  ];
  private readonly tabs: Tabs;
  /** Verktøyet et trykk på kartet retter, eller null når trykket gjelder skipet. */
  aimed: Tool | null = null;
  private readonly aimButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-aim]'),
  ];
  private noticeTimer = 0;
  private isUrgent = false;
  private readonly onNoticeEnd: () => void;
  private readonly tape: CourseTape;
  private readonly lever: SpeedLever;
  private readonly timeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-time]')];

  constructor(actions: HudActions) {
    this.tabs = new Tabs(byId('tabs'), actions.onTab);
    this.onNoticeEnd = actions.onNoticeEnd;
    this.radio = new RadioPanel({
      onTune: actions.onTune,
      onMark: actions.onMarkMessage,
      onOpen: () => this.tabs.open('panel-radio'),
    });
    this.resume.addEventListener('click', () => actions.onTimeScale(1));
    for (const button of this.aimButtons) {
      button.addEventListener('click', () => {
        const tool = button.dataset.aim as Tool;
        this.aimed = this.aimed === tool ? null : tool;
        actions.onArm(this.aimed);
      });
    }
    this.ahead.addEventListener('click', () => {
      if (this.aimed) actions.onAimAhead(this.aimed);
    });
    for (const button of this.sectorButtons) {
      button.addEventListener('click', () => {
        const on = button.dataset.sector === 'on';
        // Uten sektor er det ikke noe å rette.
        if (!on && this.aimed === 'radar') this.aimed = null;
        actions.onSector(on);
      });
    }
    for (const button of this.fireButtons) {
      button.addEventListener('click', () => actions.onFreeFire(button.dataset.fire === 'free'));
    }
    this.sendButton.addEventListener('click', actions.onSendDrone);
    this.recallButton.addEventListener('click', actions.onRecallDrones);
    this.decoyButton.addEventListener('click', actions.onDecoy);
    const { missiles, drones, radar } = CONFIG;
    this.reachSlider = new RangeSlider(byId('radar-reach'), {
      min: radar.minRange,
      max: radar.range,
      step: 1,
      describe: (miles) => `Rekker ${miles} nm, høres på ${heardAt(miles)} nm`,
      onValue: actions.onReach,
    });
    this.seekSlider = new RangeSlider(byId('seek-distance'), {
      min: missiles.minSeekFrom,
      max: missiles.maxSeekFrom,
      step: missiles.seekStep,
      describe: (miles) => `Søk ${miles} nm`,
      onValue: actions.onSeekDistance,
    });
    this.droneSlider = new RangeSlider(byId('drone-distance'), {
      min: drones.minDistance,
      max: drones.maxDistance,
      step: drones.distanceStep,
      describe: (miles) => `Flyr ${miles} nm`,
      onValue: actions.onDroneDistance,
    });
    this.markScouted.addEventListener('click', actions.onMarkScouted);
    for (const button of this.markButtons) {
      button.addEventListener('click', () => actions.onMarkKind(button.dataset.mark as MarkKind));
    }
    byId('mark-remove').addEventListener('click', actions.onMarkRemove);
    byId('mark-close').addEventListener('click', actions.onMarkClose);
    this.launchButton.addEventListener('click', actions.onLaunch);
    this.radarToggle.addEventListener('click', actions.onRadar);
    this.restart.addEventListener('click', actions.onRestart);
    this.tape = new CourseTape(byId('tape'), actions.onCourse);
    this.lever = new SpeedLever(byId('lever'), actions.onSpeed);
    for (const button of this.timeButtons) {
      button.addEventListener('click', () => actions.onTimeScale(Number(button.dataset.time)));
    }
  }

  get tab(): Tab {
    return this.tabs.active.replace('panel-', '') as Tab;
  }

  /** Trykket på kartet begynner likt hver gang en fane åpnes, så det aldri overrasker. */
  resetAim(): void {
    this.aimed = FIRST_AIM[this.tab];
  }

  update(world: World, { timeScale, selectedMark }: ViewState): void {
    const { vessel } = world;
    this.speed.textContent = formatKnots(vessel.speed);
    this.clock.textContent = formatClock(world.time);
    this.tape.update(vessel.orderedCourse, vessel.heading);
    this.updateMessages(world);
    const aims = this.aimed !== null;
    const over = isOver(world);
    this.restart.hidden = !over;
    const paused = timeScale === 0 && !over;
    this.resume.hidden = !paused;
    this.map.classList.toggle('paused', paused);
    this.tapMode.textContent = `Trykk: ${this.aimed ? STEERING[this.aimed].name : 'kurs'}`;
    this.tapMode.classList.toggle('aims', aims);
    this.tapMode.hidden = over;
    this.ahead.hidden = over || !this.aimed || STEERING[this.aimed].offset(world) === 0;
    for (const button of this.aimButtons) press(button, button.dataset.aim === this.aimed);
    const mark = world.marks.find((m) => m.id === selectedMark);
    this.markMenu.hidden = !mark;
    for (const button of this.markButtons) press(button, button.dataset.mark === mark?.kind);
    this.updateSensors(world);
    this.radio.update(world);
    this.updateLauncher(world);
    this.updateDrones(world);
    this.updateGuns(world);
    this.updateDefence(world);
    this.lever.update(vessel);
    for (const button of this.timeButtons) {
      button.disabled = over;
      press(button, Number(button.dataset.time) === timeScale);
    }
  }

  private updateSensors(world: World): void {
    const { on, reach, sector } = world.radar;
    this.radarStatus.textContent = on ? 'På' : 'Av';
    this.radarToggle.textContent = on ? 'Slå av' : 'Slå på';
    press(this.radarToggle, on);
    for (const button of this.sectorButtons) {
      press(button, (button.dataset.sector === 'on') === sector.on);
    }
    this.reachSlider.update(reach);

    const heat = heatSources(world).length > 0;
    this.infraredStatus.textContent =
      sentence(formatOffset(world.infrared.offset)) + (heat ? ', ser varme' : '');

    const last = world.bearings.at(-1);
    const hears = last !== undefined && world.time - last.time <= SIGNAL_FRESH;
    this.listeningStatus.textContent = hears ? `Radar i ${formatCourse(last.course)}` : 'Stille';
    this.sensorsLamp.hidden = !on && !heat && !hears;
  }

  private updateLauncher(world: World): void {
    const { stock, offset, seekFrom } = world.launcher;
    this.launcherName.textContent = `Missil ×${stock}`;
    this.launcherStatus.textContent = sentence(formatOffset(offset));
    this.seekSlider.update(seekFrom);
    this.launchButton.disabled = !canLaunch(world);
  }

  private updateGuns(world: World): void {
    const { stock, freeFire, readyAt } = world.guns;
    this.gunName.textContent = `Kanoner ×${stock}`;
    this.gunStatus.textContent =
      stock === 0 ? 'Tom for salver' : world.time < readyAt ? 'Lader' : 'Klar';
    for (const button of this.fireButtons) {
      press(button, (button.dataset.fire === 'free') === freeFire);
    }
  }

  private updateDrones(world: World): void {
    const { ready, offset, distance: miles, out } = world.hangar;
    this.weaponsLamp.hidden = out.length === 0 && world.missiles.length === 0;
    this.droneName.textContent = `Drone ×${ready}`;
    this.droneStatus.textContent = sentence(formatOffset(offset));
    this.droneSlider.update(miles);
    this.sendButton.disabled = ready === 0 || isOver(world);
    this.droneTrips.hidden = out.length > 0;
    this.recallButton.hidden = out.length === 0;
    this.recallButton.disabled = out.every((drone) => drone.phase === 'home');
    this.markScouted.hidden = scouted(world).length === 0;
  }

  /** Narremålet ligger på kartet, så det er ett trykk unna uansett fane. */
  private updateDefence(world: World): void {
    const { stock } = world.decoys;
    this.hull.textContent = formatShare(world.hull / CONFIG.hull.full);
    this.hull.classList.toggle('warning', world.damaged);
    this.decoyButton.hidden = knownThreats(world).length === 0 || isOver(world);
    this.decoyButton.disabled = stock === 0;
    this.decoyButton.textContent =
      stock === 0 ? 'Ingen narremål igjen' : `Slipp narremål (${stock} igjen)`;
  }

  private updateMessages(world: World): void {
    const { vessel } = world;
    // Et missil på vei er det viktigste, så varselet står til det er borte.
    if (this.isUrgent && knownThreats(world).length === 0) this.clearNotice();
    const underway = vessel.orderedSpeed > 0 || vessel.speed > 0;
    const silent = operationLog(world).length === 0;
    this.hint.hidden = !this.notice.hidden || underway || !silent || isOver(world);
    this.radioMessage.hidden = !this.notice.hidden || !this.hint.hidden;
    this.messages.classList.toggle('alarm', this.isUrgent);
    this.messages.classList.toggle('notice', !this.notice.hidden && !this.isUrgent);
  }

  announce(event: WorldEvent, world: World): void {
    if (event.type === 'message' || event.type === 'intercepted') {
      this.radio.flash();
      return;
    }
    if (event.type === 'caught' || event.type === 'shotDown') return;
    this.notice.textContent = describe(event, world);
    this.notice.hidden = false;
    this.isUrgent = event.type === 'incoming';
    clearTimeout(this.noticeTimer);
    if (this.isUrgent) return;
    this.noticeTimer = window.setTimeout(this.onNoticeEnd, NOTICE_MS);
  }

  clearNotice(): void {
    clearTimeout(this.noticeTimer);
    this.isUrgent = false;
    this.notice.hidden = true;
  }
}

/** Disse vises i radioen eller på sluttskjermen. */
type Silent = 'message' | 'intercepted' | 'caught' | 'shotDown';

function describe(event: Exclude<WorldEvent, { type: Silent }>, world: World): string {
  switch (event.type) {
    case 'signal':
      return `Fremmed radar i retning ${formatCourse(event.course)}`;
    case 'sighted':
      return 'Et fremmed skip er på synsavstand. Kom deg unna eller skyt.';
    case 'discovered':
      return `Depot ${event.number} er funnet. Du fikk ett missil, ${CONFIG.guns.depotStock} salver og en nøkkel. ${event.remaining} igjen.`;
    case 'heat':
      return `Varmekilde i retning ${formatCourse(event.course)}`;
    case 'incoming':
      return `Missil fra ${formatCourse(event.course)}! Slipp narremål.`;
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
        ? 'Dronen ser et depot. Trykk «Merk» i Våpen for å se hvor.'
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

function sentence(text: string): string {
  return text[0].toUpperCase() + text.slice(1);
}

function press(button: HTMLElement, pressed: boolean): void {
  button.setAttribute('aria-pressed', String(pressed));
}
