import type { Point } from '../sim/geometry';
import type { Upgrade } from '../sim/upgrades';
import { SHADOW } from './photo';

const HULL = new Path2D('M0-47C11-45 15-29 15-10L14 17Q12 36 0 47Q-12 36-14 17L-15-10C-15-29-11-45 0-47Z');
const WINGS = new Path2D('M-11-23L-31-17-31-9-11-4ZM11-23L31-17 31-9 11-4ZM-12 5L-30 12-30 20-10 24ZM12 5L30 12 30 20 10 24Z');
const TAIL = new Path2D('M-8 29L-21 39-21 46-4 41ZM8 29L21 39 21 46 4 41Z');
export const MOTORS = [[-29,-13],[29,-13],[-29,16],[29,16]] as const;
/** Skipet er like stort på skjermen uansett zoom: skroget er 94 punkter langt, ganger dette i piksler. */
export const SHIP_SIZE = 0.8;
/** Et tenkt mål på skroget. Det bestemmer hvor langt unna skyggen faller. */
const HULL_METRES = 90;
const ALTITUDE_METRES = 100;
const FALL = (ALTITUDE_METRES / HULL_METRES) * 94 * SHIP_SIZE;
/** Halve bredden på bildet av skyggen, og hvor myk kanten er, i piksler. */
const SHADE_REACH = 56;
const SHADE_BLUR = 7;
let shade: HTMLCanvasElement | null = null;
interface Fittings { upgrades?: readonly Upgrade[]; phase?:number; throttle?:number; damage?:number; }
function disk(ctx:CanvasRenderingContext2D,x:number,y:number,r:number):void {ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
function metal(ctx:CanvasRenderingContext2D,x:number,w:number,enemy:boolean):CanvasGradient {
 const g=ctx.createLinearGradient(x-w/2,0,x+w/2,0);
 for(const [at,c] of [[0,'#242824'],[.18,enemy?'#69483a':'#666957'],[.36,'#a19d82'],[.53,enemy?'#815648':'#777b67'],[.78,'#42473e'],[1,'#20251f']] as const)g.addColorStop(at,c);
 return g;
}
/** Skyggen på bakken. Den faller samme vei som skyggene til husene, så langt unna at skipet ser ut til å sveve. */
export function drawShipShadow(ctx: CanvasRenderingContext2D, { x, y }: Point, heading: number): void {
  shade ??= makeShade();
  ctx.save();
  ctx.translate(x + SHADOW.x * FALL, y + SHADOW.y * FALL);
  ctx.rotate((heading * Math.PI) / 180);
  ctx.globalAlpha = 0.72;
  ctx.drawImage(shade, -SHADE_REACH, -SHADE_REACH, SHADE_REACH * 2, SHADE_REACH * 2);
  ctx.restore();
}

/** Uskarpheten er treg å regne ut, så skyggen lages én gang. */
function makeShade(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const sharp = 2;
  canvas.width = canvas.height = SHADE_REACH * 2 * sharp;
  const ctx = canvas.getContext('2d')!;
  // Formene tegnes utenfor bildet, så bare den uskarpe skyggen av dem blir med.
  const away = canvas.width * 2;
  ctx.shadowColor = '#000';
  ctx.shadowBlur = SHADE_BLUR * sharp;
  ctx.shadowOffsetX = away;
  ctx.translate(canvas.width / 2 - away, canvas.height / 2);
  ctx.scale(SHIP_SIZE * sharp, SHIP_SIZE * sharp);
  const shape = new Path2D();
  for (const part of [HULL, WINGS, TAIL]) shape.addPath(part);
  for (const [mx, my] of MOTORS) {
    shape.moveTo(mx + 10, my);
    shape.arc(mx, my, 10, 0, Math.PI * 2);
  }
  ctx.fill(shape);
  return canvas;
}

/** Originalt fartøy, sett ovenfra. Utstyr kommer kun fra kjente oppgraderinger. */
export function drawAirship(ctx:CanvasRenderingContext2D,{x,y}:Point,heading:number,isOwn:boolean,fit:Fittings={}):void {
 const phase=fit.phase??0, throttle=fit.throttle??.65, damage=fit.damage??0, upgrades=fit.upgrades??[];
 const enemy=!isOwn;
 ctx.save();ctx.translate(x,y);ctx.rotate(heading*Math.PI/180);ctx.scale(SHIP_SIZE,SHIP_SIZE);
 ctx.strokeStyle='#181c16';ctx.lineWidth=1.3;ctx.lineJoin='round';
 for(const path of [WINGS,TAIL]){ctx.fillStyle=metal(ctx,0,62,enemy);ctx.fill(path);ctx.stroke(path);}
 for(const [mx,my] of MOTORS){
  ctx.save();ctx.translate(mx,my);ctx.fillStyle=metal(ctx,0,16,enemy);ctx.beginPath();ctx.roundRect(-7,-11,14,25,5);ctx.fill();ctx.stroke();
  ctx.fillStyle='#171c16';disk(ctx,0,0,10);ctx.strokeStyle='#8d8c76';ctx.lineWidth=1.3;ctx.stroke();
  if(throttle>.45){ctx.fillStyle='#b9c1a22a';disk(ctx,0,0,8.7);}
  ctx.rotate(phase*(1+throttle*12)+mx*.08+my);
  for(let i=0;i<3;i++){ctx.rotate(Math.PI*2/3);ctx.fillStyle=throttle>.45?'#c6c9b16a':'#b5b6a1';ctx.beginPath();ctx.ellipse(0,-4.5,1.8,4,0,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle='#a6a38d';disk(ctx,0,0,2.7);ctx.restore();
  ctx.fillStyle='#302c23';ctx.fillRect(mx-2,my+11,4,4);
 }
 ctx.fillStyle=metal(ctx,0,30,enemy);ctx.fill(HULL);ctx.strokeStyle='#141913';ctx.lineWidth=1.6;ctx.stroke(HULL);
 ctx.save();ctx.clip(HULL);
 for(let y=-32;y<43;y+=9){
  ctx.strokeStyle='#252a2488';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(-15,y);ctx.quadraticCurveTo(0,y+2,15,y);ctx.stroke();
  ctx.strokeStyle='#d5c9a933';ctx.beginPath();ctx.moveTo(-14,y+.9);ctx.lineTo(14,y+.9);ctx.stroke();
  for(let x=-12;x<=12;x+=4){ctx.fillStyle='#12171099';disk(ctx,x,y+2,0.6);ctx.fillStyle='#bcb69b77';disk(ctx,x-.25,y+1.75,.3);}
 }
 ctx.fillStyle='#1b201b44';ctx.fillRect(9,-38,8,81);ctx.fillStyle='#b3aa8b22';ctx.fillRect(-9,-42,4,86);
 if(damage>.12){ctx.fillStyle='rgba(23,20,15,'+Math.min(.8,damage)+')';for(let i=0;i<5;i++){const sy=-25+i*12;ctx.beginPath();ctx.ellipse(Math.sin(i*5)*9,sy,4+damage*3,8,.4,0,Math.PI*2);ctx.fill();}}
 ctx.restore();
 // Glassnese, rammer, rygg og navigasjonslys.
 const glass=ctx.createLinearGradient(-8,0,8,0);glass.addColorStop(0,'#172b2b');glass.addColorStop(.38,'#829794');glass.addColorStop(1,'#273b38');
 ctx.fillStyle=glass;ctx.strokeStyle='#a4a38a';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(0,-43);ctx.quadraticCurveTo(9,-38,8,-29);ctx.lineTo(-8,-29);ctx.quadraticCurveTo(-9,-38,0,-43);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(0,-42);ctx.lineTo(0,-29);ctx.moveTo(-7,-35);ctx.lineTo(7,-35);ctx.stroke();
 ctx.fillStyle='#3c4338';ctx.strokeStyle='#b0a98e';ctx.beginPath();ctx.roundRect(-5,-23,10,12,2);ctx.fill();ctx.stroke();
 if(upgrades.includes('hull')){ctx.strokeStyle='#a9a085';ctx.lineWidth=2;ctx.stroke(HULL);}
 if(upgrades.includes('listening')){ctx.strokeStyle='#b8b5a0';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(-4,-5);ctx.lineTo(-4,8);ctx.lineTo(4,8);ctx.stroke();}
 if(upgrades.includes('radar')){ctx.save();ctx.translate(0,-3);ctx.fillStyle='#252c23';disk(ctx,0,0,6);ctx.rotate(phase*.7);ctx.fillStyle='#c2bba0';ctx.fillRect(-10,-1.6,20,3.2);ctx.restore();}
 if(upgrades.includes('infrared')){ctx.fillStyle='#9b7749';disk(ctx,0,-25,3);}
 if(upgrades.includes('missile')){for(const sx of [-1,1]){ctx.fillStyle='#4c4e42';ctx.strokeStyle='#aaa58a';ctx.beginPath();ctx.roundRect(sx*19-3,-1,6,15,2);ctx.fill();ctx.stroke();}}
 if(upgrades.includes('drone')){ctx.fillStyle='#252b23';ctx.strokeStyle='#8b8e75';ctx.fillRect(-7,13,14,10);ctx.strokeRect(-7,13,14,10);}
 if(upgrades.includes('guns')){ctx.fillStyle='#7d7e6b';disk(ctx,0,26,5);ctx.fillStyle='#292d25';ctx.fillRect(-2,26,4,10);}
 ctx.fillStyle=enemy?'#ed725e':'#cebb86';ctx.fillRect(-4,32,8,2);
 ctx.fillStyle='#d45c47';disk(ctx,-30,-19,1.8);ctx.fillStyle='#8fbd8b';disk(ctx,30,-19,1.8);
 ctx.restore();
}
