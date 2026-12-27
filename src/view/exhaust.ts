import { CONFIG } from '../sim/config';
import type { World } from '../sim/world';
import type { Point } from '../sim/geometry';
import type { MapView } from './drawMap';
import { MOTORS, shipSize } from './airship';

interface Puff extends Point {vx:number;vy:number;age:number;life:number;radius:number;dark:boolean;}
export class Exhaust {
 private puffs:Puff[]=[];
 private carry=0;
 private phase=0;
 reset():void{this.puffs=[];this.carry=0;this.phase=0;}
 get rotation():number{return this.phase;}
 update(world:World,dt:number,scale:number):void {
  const {vessel}=world, damage=1-world.hull/world.maxHull;
  const power=Math.max(0,vessel.orderedSpeed,vessel.speed)/CONFIG.fullSpeed;
  this.phase+=dt*(.5+power);
  for(const p of this.puffs){p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;}
  this.puffs=this.puffs.filter(p=>p.age<p.life);
  this.carry+=dt*(3+power*32+damage*18);
  const angle=vessel.heading*Math.PI/180, s=Math.sin(angle),c=Math.cos(angle);
  while(this.carry>=1){this.carry--;if(this.puffs.length>=220)continue;
   const [mx,my]=MOTORS[Math.floor(Math.random()*MOTORS.length)];
   const offset=shipSize(Math.max(scale,4))/Math.max(scale,4);
   const x=mx*offset,y=(my+12)*offset;
   const drift=.3+power*.65;
   this.puffs.push({x:vessel.position.x+x*c-y*s,y:vessel.position.y+x*s+y*c,
    vx:-s*drift+(Math.random()-.5)*.45,vy:c*drift+(Math.random()-.5)*.45,
    age:0,life:1.8+Math.random()*2.5,radius:.12+Math.random()*.15,dark:damage>.28||Math.random()<power*.4});
  }
 }
 draw({ctx,camera}:MapView):void {
  if(camera.scale<4)return;
  ctx.save();
  for(const p of this.puffs){const q=camera.toScreen(p);const t=p.age/p.life;const r=Math.max(1,(p.radius+t*.65)*camera.scale*shipSize(camera.scale));const a=(1-t)*.30;
   const g=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,r);
   g.addColorStop(0,p.dark?'rgba(24,25,21,'+a+')':'rgba(155,155,140,'+a+')');
   g.addColorStop(.5,p.dark?'rgba(43,44,36,'+a*.65+')':'rgba(128,130,120,'+a*.6+')');g.addColorStop(1,'rgba(90,90,80,0)');
   ctx.fillStyle=g;ctx.fillRect(q.x-r,q.y-r,2*r,2*r);
  }ctx.restore();
 }
}
