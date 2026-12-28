import { CONFIG } from '../../sim/config';
import type { World } from '../../sim/world';

/** Motor og propell: syntetiske lydlag, styrt av faktisk fart og skade. */
export class EngineSound {
 private master:GainNode;
 private engine:OscillatorNode;
 private rotor:OscillatorNode;
 private pulse:OscillatorNode;
 private wind:GainNode;
 private windFilter:BiquadFilterNode;
 constructor(private ctx:AudioContext,noise:AudioBuffer) {
  this.master=new GainNode(ctx,{gain:0});
  this.master.connect(new DynamicsCompressorNode(ctx)).connect(ctx.destination);
  this.engine=new OscillatorNode(ctx,{type:'sawtooth',frequency:35});
  const low=new BiquadFilterNode(ctx,{type:'lowpass',frequency:160,Q:.8});
  this.engine.connect(low).connect(new GainNode(ctx,{gain:.20})).connect(this.master);
  this.rotor=new OscillatorNode(ctx,{type:'triangle',frequency:62});
  this.rotor.connect(new GainNode(ctx,{gain:.13})).connect(this.master);
  this.pulse=new OscillatorNode(ctx,{type:'sine',frequency:8});
  this.pulse.connect(new GainNode(ctx,{gain:8})).connect(this.engine.frequency);
  this.wind=new GainNode(ctx,{gain:0});
  this.windFilter=new BiquadFilterNode(ctx,{type:'lowpass',frequency:350});
  const source=new AudioBufferSourceNode(ctx,{buffer:noise,loop:true});
  source.connect(this.windFilter).connect(this.wind).connect(this.master);
  source.start();this.engine.start();this.rotor.start();this.pulse.start();
 }
 update(world:World,duck:boolean):void{
  const at=this.ctx.currentTime, power=Math.max(world.vessel.speed,world.vessel.orderedSpeed)/CONFIG.fullSpeed;
  const damage=1-world.hull/CONFIG.hull.full;
  this.master.gain.setTargetAtTime((.13+power*.35)*(duck ? .3 : 1),at,.15);
  this.engine.frequency.setTargetAtTime(29+power*43,at,.18);
  this.rotor.frequency.setTargetAtTime(48+power*75,at,.18);
  this.pulse.frequency.setTargetAtTime(5+power*9+damage*3,at,.2);
  this.wind.gain.setTargetAtTime(.04+power*.2+damage*.09,at,.2);
  this.windFilter.frequency.setTargetAtTime(220+power*1200,at,.2);
 }
 click():void {
  if(this.ctx.state!=='running')return;
  const t=this.ctx.currentTime,osc=new OscillatorNode(this.ctx,{type:'square',frequency:240}),gain=new GainNode(this.ctx,{gain:.035});
  gain.gain.exponentialRampToValueAtTime(.0001,t+.055);osc.connect(gain).connect(this.ctx.destination);osc.start(t);osc.stop(t+.06);
 }
}
