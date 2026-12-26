import { CONFIG } from '../sim/config';
import type { Point } from '../sim/geometry';
import { heatSources } from '../sim/infrared';
import { canJam } from '../sim/jammer';
import { canLaunch } from '../sim/missiles';
import type { MarkKind } from '../sim/marks';
import { heardAt } from '../sim/radar';
import { knownThreats } from '../sim/threats';
import { isOver, scouted, type World, type WorldEvent } from '../sim/world';
import { CourseDial } from './courseDial';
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
import { attachRepeat } from './repeat';
import { Tabs } from './tabs';
import { STEERING, tapTarget, toolOf, type Steerable } from './tools';
import { ValueSlider } from './valueSlider';

const NOTICE_MS = 5000;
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
  /** Retter et verktøy mot en kurs. */
  onAim: (tool: Steerable, course: number) => void;
  onAimAhead: (tool: Steerable) => void;
  onMarkScouted: () => void;
  onMarkKind: (kind: MarkKind) => void;
  onMarkRemove: () => void;
  onMarkClose: () => void;
  onToggleBearings: () => void;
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
  onJammer: () => void;
  /** Loggen i radioen er åpnet eller lukket. */
  onLogOpen: () => void;
  onLogClose: () => void;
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
  private readonly map = byId('map').parentElement!;
  private readonly resume = byId('resume');
  private readonly tapMode = byId('tap-mode');
  private readonly radarLamp = byId('radar-lamp');
  private readonly radarStatus = byId('radar-status');
  private readonly radarToggle = byId('radar-toggle');
  private readonly radarSearch = byId('radar-search');
  private readonly sectorToggle = byId('sector-toggle');
  private readonly reachSlider: ValueSlider;
  private readonly listeningLamp = byId('listening-lamp');
  private readonly listeningStatus = byId('listening-status');
  private readonly bearingsToggle = byId('bearings-toggle');
  private readonly radio: RadioPanel;
  private readonly infraredLamp = byId('infrared-lamp');
  private readonly infraredStatus = byId('infrared-status');
  private readonly weaponsLamp = byId('weapons-lamp');
  private readonly launcherStatus = byId('launcher-status');
  private readonly launcherAim = byId('launcher-aim');
  private readonly launchButton = byId<HTMLButtonElement>('launch');
  private readonly gunStatus = byId('gun-status');
  private readonly fireButtons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-fire]'),
  ];
  private readonly dronesLamp = byId('drones-lamp');
  private readonly droneStatus = byId('drone-status');
  private readonly droneAim = byId('drone-aim');
  private readonly sendButton = byId<HTMLButtonElement>('send-drone');
  private readonly recallButton = byId<HTMLButtonElement>('recall-drones');
  private readonly decoyButton = byId<HTMLButtonElement>('decoy');
  private readonly jammerLamp = byId('jammer-lamp');
  private readonly jammerStatus = byId('jammer-status');
  private readonly jammerEffect = byId('jammer-effect');
  private readonly jammerCharge = byId<HTMLMeterElement>('jammer-charge');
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
  private readonly tape: CourseTape;
  private readonly compass: CourseDial;
  /** Retningsvelgerne og knappene som retter verktøyet rett fram igjen. */
  private readonly aims: Record<Steerable, { dial: CourseDial; ahead: HTMLElement }>;
  private readonly lever: SpeedLever;
  private readonly timeButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-time]')];

  constructor(actions: HudActions) {
    this.tabs = new Tabs(byId('tabs'), actions.onTab);
    this.radio = new RadioPanel({
      onTune: actions.onTune,
      onMark: actions.onMarkMessage,
      onLogOpen: actions.onLogOpen,
      onLogClose: actions.onLogClose,
    });
    this.resume.addEventListener('click', () => actions.onTimeScale(1));
    const aim = (tool: Steerable) => {
      const ahead = byId(`${tool}-ahead`);
      ahead.addEventListener('click', () => actions.onAimAhead(tool));
      const dial = new CourseDial(byId(`${tool}-dial`), (course) => actions.onAim(tool, course));
      return { dial, ahead };
    };
    this.aims = {
      radar: aim('radar'),
      infrared: aim('infrared'),
      weapons: aim('weapons'),
      drones: aim('drones'),
    };
    for (const button of this.fireButtons) {
      button.addEventListener('click', () => actions.onFreeFire(button.dataset.fire === 'free'));
    }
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
    this.markScouted.addEventListener('click', actions.onMarkScouted);
    for (const button of this.markButtons) {
      button.addEventListener('click', () => actions.onMarkKind(button.dataset.mark as MarkKind));
    }
    byId('mark-remove').addEventListener('click', actions.onMarkRemove);
    byId('mark-close').addEventListener('click', actions.onMarkClose);
    this.sectorToggle.addEventListener('click', actions.onSector);
    this.launchButton.addEventListener('click', actions.onLaunch);
    this.radarToggle.addEventListener('click', actions.onRadar);
    this.bearingsToggle.addEventListener('click', actions.onToggleBearings);
    this.restart.addEventListener('click', actions.onRestart);
    this.tape = new CourseTape(byId('tape'), actions.onCourse);
    this.compass = new CourseDial(byId('compass'), actions.onCourse);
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
    this.tape.update(vessel.orderedCourse, vessel.heading);
    this.compass.update(vessel.orderedCourse, vessel.heading);
    const underway = vessel.orderedSpeed > 0 || vessel.speed > 0;
    // Hintet gjelder Styring, og ville dekket siktet i de andre fanene.
    this.hint.hidden = underway || isOver(world) || this.openPanel !== 'panel-helm' || !this.notice.hidden;
    const over = isOver(world);
    this.restart.hidden = !over;
    const paused = timeScale === 0 && !over;
    this.resume.hidden = !paused;
    this.map.classList.toggle('paused', paused);
    const aims = tapTarget(toolOf(this.openPanel)) !== null;
    this.tapMode.textContent = aims ? 'Trykk: sikte' : 'Trykk: kurs';
    this.tapMode.classList.toggle('aims', aims);
    this.tapMode.hidden = over;
    const mark = world.marks.find((m) => m.id === selectedMark);
    this.markMenu.hidden = !mark;
    for (const button of this.markButtons) press(button, button.dataset.mark === mark?.kind);
    this.updateRadar(world);
    this.updateListening(world, showOldBearings);
    this.radio.update(world);
    this.updateInfrared(world);
    this.updateLauncher(world);
    this.updateDrones(world);
    this.updateDefence(world);
    this.updateJammer(world);
    this.lever.update(vessel);
    for (const button of this.timeButtons) {
      button.disabled = over;
      press(button, Number(button.dataset.time) === timeScale);
    }
  }

  /** Retningsvelgeren til et verktøy. Den er dempet når retningen ikke brukes. */
  private updateAim(tool: Steerable, world: World, offset: number, inUse = true): void {
    const { dial, ahead } = this.aims[tool];
    dial.update(STEERING[tool].course(world), world.vessel.heading);
    byId(`${tool}-dial`).classList.toggle('unused', !inUse);
    ahead.hidden = offset === 0 || !inUse;
  }

  private updateRadar(world: World): void {
    const { on, reach, sector } = world.radar;
    this.radarLamp.hidden = !on;
    this.updateAim('radar', world, sector.offset, sector.on);
    this.radarToggle.textContent = on ? 'Slå av' : 'Slå på';
    press(this.radarToggle, on);
    press(this.sectorToggle, sector.on);
    this.reachSlider.update(reach);
    this.radarStatus.textContent = !on
      ? 'Av.'
      : world.jammer.on
        ? 'Blindet av jammeren.'
        : `På. Høres på ${heardAt(reach)} nm.`;
    this.radarSearch.textContent =
      `Rekker ${reach} nm` + (sector.on ? `\n${sentence(formatOffset(sector.offset))}` : '');
  }

  private updateListening(world: World, showOldBearings: boolean): void {
    const last = world.bearings.at(-1);
    const hearing = last !== undefined && world.time - last.time <= SIGNAL_FRESH;
    this.listeningLamp.hidden = !hearing;
    this.listeningStatus.textContent = hearing
      ? 'Hører en fremmed radar. Avstanden er ukjent.'
      : 'Lytter. Ingen radar å høre nå.';
    this.bearingsToggle.textContent = showOldBearings ? 'Skjul gamle' : 'Vis gamle';
    press(this.bearingsToggle, showOldBearings);
  }

  private updateInfrared(world: World): void {
    const { offset } = world.infrared;
    this.infraredLamp.hidden = heatSources(world).length === 0;
    this.updateAim('infrared', world, offset);
    this.infraredStatus.textContent = sentence(formatOffset(offset));
  }

  private updateLauncher(world: World): void {
    const { stock, offset, seekFrom } = world.launcher;
    const flying = world.missiles.length;
    this.weaponsLamp.hidden = flying === 0;
    this.updateAim('weapons', world, offset);
    this.launcherStatus.textContent =
      `${stock} ${stock === 1 ? 'missil' : 'missiler'}` + (flying > 0 ? `, ${flying} i luften` : '');
    this.launcherAim.textContent = `${sentence(formatOffset(offset))}\nSøk: ${seekFrom} nm`;
    this.seekSlider.update(seekFrom);
    this.launchButton.disabled = !canLaunch(world);
    this.updateGuns(world);
  }

  /** Kanonene deler fane med missilene. */
  private updateGuns(world: World): void {
    const { stock, freeFire, readyAt } = world.guns;
    this.gunStatus.textContent =
      `${stock} ${stock === 1 ? 'salve' : 'salver'}` +
      (stock > 0 && world.time < readyAt ? '. Lader.' : '');
    for (const button of this.fireButtons) {
      press(button, (button.dataset.fire === 'free') === freeFire);
    }
  }

  private updateDrones(world: World): void {
    const { ready, offset, distance: miles, out } = world.hangar;
    this.dronesLamp.hidden = out.length === 0;
    this.updateAim('drones', world, offset);
    this.droneStatus.textContent = `${ready} klar` + (out.length > 0 ? `, ${out.length} ute` : '');
    this.droneAim.textContent = `${sentence(formatOffset(offset))}\nFlyr ${miles} nm`;
    this.droneSlider.update(miles);
    this.markScouted.hidden = scouted(world).length === 0;
    this.sendButton.disabled = ready === 0 || isOver(world);
    this.recallButton.disabled = out.every((drone) => drone.phase === 'home');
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

  private updateJammer(world: World): void {
    const { on, charge } = world.jammer;
    const { range, exposureRange, runSeconds } = CONFIG.jammer;
    this.jammerLamp.hidden = !on;
    const left = Math.ceil((charge * runSeconds) / 60);
    this.jammerStatus.textContent = on
      ? `Støy på. Holder i ${left} min.`
      : `Av. Rekker til ${left} min.`;
    this.jammerEffect.textContent =
      `Blinder radar og missiler innen ${range} nm, også egen radar. Høres på ${exposureRange} nm.`;
    this.jammerToggle.textContent = on ? 'Slå av jammer' : 'Slå på jammer';
    this.jammerToggle.disabled = !on && !canJam(world);
    press(this.jammerToggle, on);
    this.jammerCharge.value = charge;
  }

  announce(event: WorldEvent, world: World): void {
    if (event.type === 'message' || event.type === 'intercepted') {
      this.radio.flash();
      return;
    }
    if (event.type === 'caught' || event.type === 'shotDown') return;
    this.notice.textContent = describe(event, world);
    this.notice.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => this.clearNotice(), NOTICE_MS);
  }

  clearNotice(): void {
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
      return `Depot ${event.number} er funnet. Du fikk ett missil, ${CONFIG.guns.depotStock} salver og en kodenøkkel. ${event.remaining} igjen.`;
    case 'heat':
      return `Varmekilde i retning ${formatCourse(event.course)}`;
    case 'jammerEmpty':
      return 'Jammeren er tom og lader.';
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
        ? 'Dronen ser et depot. Trykk «Merk» i Droner for å se hvor.'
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
