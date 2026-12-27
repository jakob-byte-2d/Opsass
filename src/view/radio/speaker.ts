import type { Intercept } from '../../sim/codes';
import { beaconStrength } from '../../sim/mission';
import { isTunedTo } from '../../sim/radio';
import type { World } from '../../sim/world';
import { clipsOf } from './chatter';
import { EngineSound } from './engine';
import OFFSETS from './voices.json';
import voicesUrl from './voices.mp3?url';

const STORED = 'opsass-sound';
/** Opptaket som ligger bak meldinger uten nøkkel. Det er alltid det samme, så det ikke røper noe. */
const SCRAMBLED = ['goose-patrol0'];
/** Så mange meldinger kan vente mens en annen blir sagt. */
const QUEUE = 2;
/** Tid mellom pipene fra nødsenderen, langt unna og helt inntil. */
const BEEP_FAR = 2.2;
const BEEP_NEAR = 0.3;

/** Lyden fra radioen: talen til fienden og pipene fra nødsenderen. */
export class Speaker {
  private ctx: AudioContext | null = null;
  private voices: AudioBuffer | null = null;
  private noise: AudioBuffer | null = null;
  private engine: EngineSound | null = null;
  private queue: Intercept[] = [];
  /** Kildene til meldingen som blir sagt nå. */
  private speaking: AudioScheduledSourceNode[] = [];
  private speakingUntil = 0;
  private nextBeep = 0;
  private isOn = readSetting();

  constructor() {
    // Nettleseren slipper ikke fram lyd før spilleren har rørt skjermen.
    document.addEventListener('click', (event) => {
      if (this.isOn && event.target instanceof Element && event.target.closest('button')) this.engine?.click();
    });
    for (const type of ['pointerup', 'keydown'] as const) {
      document.addEventListener(type, () => void this.start(), { once: true });
    }
  }

  get on(): boolean {
    return this.isOn;
  }

  toggle(): void {
    this.isOn = !this.isOn;
    if (!this.isOn) this.hush();
    try {
      localStorage.setItem(STORED, this.isOn ? 'on' : 'off');
    } catch {
      // Uten lagring gjelder valget til spillet lukkes.
    }
  }

  say(intercept: Intercept): void {
    if (this.isOn && this.voices) this.queue = [...this.queue, intercept].slice(-QUEUE);
  }

  /** Kalles for hvert bilde. Lyden stopper med spillet. */
  update(world: World, isPaused: boolean): void {
    const { ctx } = this;
    if (!ctx) return;
    if (isPaused || !this.isOn) {
      if (ctx.state === 'running') void ctx.suspend();
      return;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.queue.length > 0 && ctx.currentTime >= this.speakingUntil) this.play(this.queue.shift()!);
    this.engine?.update(world, ctx.currentTime < this.speakingUntil);
    const strength = isTunedTo(world, world.mission.beacon) ? beaconStrength(world) : 0;
    if (strength > 0 && ctx.currentTime >= this.nextBeep) {
      this.beep(strength);
      this.nextBeep = ctx.currentTime + BEEP_FAR + (BEEP_NEAR - BEEP_FAR) * strength;
    }
  }

  hush(): void {
    for (const source of this.speaking) source.stop();
    this.speaking = [];
    this.queue = [];
    this.speakingUntil = 0;
  }

  private async start(): Promise<void> {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.noise = makeNoise(this.ctx);
    this.engine = new EngineSound(this.ctx, this.noise);
    try {
      this.voices = await this.ctx.decodeAudioData(await load(voicesUrl));
    } catch (error) {
      // Meldingene kan fortsatt leses.
      console.warn('Fant ikke talen til radioen', error);
    }
  }

  private play({ message }: Intercept): void {
    const { ctx, voices } = this;
    if (!ctx || !voices) return;
    const out = radioBand(ctx);
    let at = ctx.currentTime + 0.15;
    const from = ctx.currentTime;
    this.speaking = [];
    const input = message ? out : scrambler(ctx, out, this.speaking);
    for (const name of message ? clipsOf(message) : SCRAMBLED) {
      const [offset, length] = (OFFSETS as Record<string, number[]>)[name];
      const clip = new AudioBufferSourceNode(ctx, { buffer: voices });
      clip.connect(input);
      clip.start(at, offset, length);
      this.speaking.push(clip);
      at += length + (name.endsWith('position') ? 0.05 : 0.02);
    }
    for (const source of this.speaking) source.stop(at);
    this.hiss(out, from, at + 0.2);
    this.speakingUntil = at + 0.6;
  }

  /** Suset bak stemmen, med et knepp når senderen slås på og av. */
  private hiss(out: AudioNode, from: number, until: number): void {
    const ctx = this.ctx!;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    const gain = new GainNode(ctx, { gain: 0.35 });
    gain.gain.setValueAtTime(0.35, from);
    gain.gain.setTargetAtTime(0.05, from + 0.06, 0.03);
    gain.gain.setValueAtTime(0.35, until - 0.12);
    source.connect(gain).connect(out);
    source.start(from);
    source.stop(until);
    this.speaking.push(source);
  }

  private beep(strength: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const tone = new OscillatorNode(ctx, { frequency: 880 });
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setTargetAtTime(0.04 + 0.12 * strength, now, 0.005);
    gain.gain.setTargetAtTime(0, now + 0.09, 0.01);
    tone.connect(gain).connect(ctx.destination);
    tone.start(now);
    tone.stop(now + 0.2);
  }
}

/** En liten høyttaler: smalt lydbånd og litt overstyrt. */
function radioBand(ctx: AudioContext): AudioNode {
  const high = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 420 });
  const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2800 });
  const curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 2.5));
  const drive = new WaveShaperNode(ctx, { curve });
  high.connect(drive).connect(low).connect(new GainNode(ctx, { gain: 0.7 })).connect(ctx.destination);
  return high;
}

/** Snur tonene i stemmen på hodet, som en ekte taleforvrenger. */
function scrambler(ctx: AudioContext, out: AudioNode, running: AudioScheduledSourceNode[]): AudioNode {
  const input = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2800 });
  const mixer = new GainNode(ctx, { gain: 0 });
  const carrier = new OscillatorNode(ctx, { frequency: 3000 });
  carrier.connect(mixer.gain);
  carrier.start();
  running.push(carrier);
  input.connect(mixer).connect(out);
  return input;
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Bygget som én fil ligger lyden i selve adressen, og den kan ikke alltid hentes med `fetch`. */
async function load(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
  const bytes = atob(url.slice(url.indexOf(',') + 1));
  return Uint8Array.from(bytes, (c) => c.charCodeAt(0)).buffer;
}

function readSetting(): boolean {
  try {
    return localStorage.getItem(STORED) !== 'off';
  } catch {
    return true;
  }
}
