import type { DevelopmentPlayEffect } from '../../rules/state.ts';
import { developmentFrame, createDevelopmentClock, svgDevelopmentReplaces, type DevelopmentFrame } from './development-timeline.ts';

const NS='http://www.w3.org/2000/svg';
const el=(tag:string,attrs:Record<string,string>)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const select=(root:SVGSVGElement,attr:string,id:string)=>Array.from(root.querySelectorAll<SVGElement>(`[${attr}]`)).find(n=>n.getAttribute(attr)===id);

/** Transient SVG overlays; the underlying board stays mounted until completion. */
export class SvgDevelopmentEffect {
 private siblings:SvgDevelopmentEffect[]=[];
 private raf=0; private elapsed=createDevelopmentClock(); private overlay:SVGGElement; private modified:SVGElement[]=[]; private frame:DevelopmentFrame|null=null;
 private tiles:SVGElement[]=[]; private fragments:SVGElement[]=[]; private target?:SVGElement; private flying:SVGElement[]=[]; private replacement?:SVGElement; private missile?:SVGElement; private burst?:SVGElement; private smoke?:SVGElement;
 constructor(private svg:SVGSVGElement, private effect:DevelopmentPlayEffect, private complete:()=>void, private reduced:boolean){
  if(effect.vertexIds?.length){
   const [vertexId,...others]=effect.vertexIds;
   this.effect=effect={...effect,vertexIds:undefined,vertexId};
   this.siblings=others.map(id=>new SvgDevelopmentEffect(svg,{...effect,vertexId:id},()=>{},reduced));
  }
  this.overlay=el('g',{'data-development-overlay':effect.card,'pointer-events':'none'}) as SVGGElement;svg.append(this.overlay);
  if(effect.card==='swap-terrain'&&effect.hexIds){
   this.tiles=effect.hexIds.map(id=>select(svg,'data-hex-id',id)).filter((x):x is SVGElement=>!!x);
   const art=':scope > .terrain-art, :scope > .tile-resource',numbers=':scope > [class^="island-token"], :scope > .island-number';
   const selector=effect.swapMode==='numbers'?numbers:effect.swapMode==='both'?art+', '+numbers:art;
   for(const tile of this.tiles){const g=el('g',{'data-development-flight':'true'});for(const n of Array.from(tile.querySelectorAll<SVGElement>(selector))){const clone=n.cloneNode(true) as SVGElement;g.append(clone);this.modified.push(n);}this.overlay.append(g);this.flying.push(g);}
  } else if(effect.card==='earthquake'){
   for(const id of effect.hexIds??[effect.hexId!]){const hex=select(svg,'data-hex-id',id);if(hex)this.tiles.push(hex);}
   for(const road of effect.roads??[]){const original=select(svg,'data-road-id',road.edgeId);if(!original)continue;this.modified.push(original);for(let i=0;i<2;i++){const fragment=original.cloneNode(true) as SVGElement;fragment.removeAttribute('data-road-id');fragment.setAttribute('data-development-fragment',String(i));for(const line of Array.from(fragment.querySelectorAll('line'))){const x1=Number(line.getAttribute('x1')),y1=Number(line.getAttribute('y1')),x2=Number(line.getAttribute('x2')),y2=Number(line.getAttribute('y2'));line.setAttribute(i?'x1':'x2',String((x1+x2)/2));line.setAttribute(i?'y1':'y2',String((y1+y2)/2));}this.overlay.append(fragment);this.fragments.push(fragment);}}
  } else if((effect.card==='upgrade'||effect.card==='missile')&&effect.vertexId){
   this.target=select(svg,'data-vertex-id',effect.vertexId);
   if(effect.card==='upgrade'&&this.target){const x=Number(this.target.dataset.boardX),y=Number(this.target.dataset.boardY);this.replacement=el('path',{d:`M${x-.33} ${y+.2}V${y-.07}H${x-.14}V${y-.19}H${x-.055}V${y-.31}H${x+.09}V${y-.19}H${x+.19}V${y-.07}H${x+.33}V${y+.2}Z`,fill:this.target.querySelector('.game-building-shell')?.getAttribute('fill')??'#777',stroke:'#173027','stroke-width':'.045','data-development-replacement':'city'});this.overlay.append(this.replacement);}
   if(effect.card==='missile'&&this.target){const x=Number(this.target.dataset.boardX),y=Number(this.target.dataset.boardY);this.replacement=el('path',{d:`M${x-.24} ${y+.19}V${y-.03}L${x} ${y-.25}L${x+.24} ${y-.03}V${y+.19}Z`,fill:this.target.querySelector('.game-building-shell')?.getAttribute('fill')??'#777',stroke:'#173027','stroke-width':'.045','data-development-replacement':'settlement'});this.missile=el('path',{d:`M${x} ${y-.3}l-.10-.30 .10-.20 .10 .20Z`,fill:'#e7ecec',stroke:'#704036','stroke-width':'.04','data-development-missile':'true'});this.burst=el('circle',{cx:String(x),cy:String(y),r:'.12',fill:'#ffac30',stroke:'#fff4ad','stroke-width':'.09','data-development-explosion':'true'});this.smoke=el('g',{'data-development-smoke':'true'});for(const [dx,dy,r] of [[-.2,0,.23],[.17,-.08,.27],[0,-.26,.3]])this.smoke.append(el('circle',{cx:String(x+dx),cy:String(y+dy),r:String(r),fill:'#6b6b69'}));if(!effect.fused)this.overlay.append(this.replacement);this.overlay.append(this.missile,this.burst,this.smoke);}
  }
  this.raf=requestAnimationFrame(this.tick);
 }
 private tick=(now:number)=>{const frame=developmentFrame(this.effect.card,this.elapsed(now),this.reduced);this.frame=frame;if(!frame){this.dispose();this.complete();return;}this.svg.dataset.developmentEffect=this.effect.card;this.svg.dataset.developmentPhase=frame.phase;this.svg.dataset.developmentProgress=frame.progress.toFixed(3);
  const flash=frame.phase==='flash-one'||frame.phase==='flash-two';for(const tile of this.tiles)tile.classList.toggle('development-flash',flash);this.target?.classList.toggle('development-flash',flash);
  const replaces=svgDevelopmentReplaces(this.effect.card,frame.phase),flight=this.effect.card==='swap-terrain'&&replaces;for(const n of this.modified)n.style.visibility=replaces?'hidden':'';
  if(this.flying.length===2){const a=(this.tiles[0] as SVGGraphicsElement).getBBox(),b=(this.tiles[1] as SVGGraphicsElement).getBBox(),dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2,p=frame.phase==='reveal'?1:frame.progress;this.flying.forEach((g,i)=>{g.style.display=flight?'':'none';const sign=i? -1:1;g.setAttribute('transform',`translate(${sign*dx*p} ${sign*dy*p-Math.sin(Math.PI*p)*.8})`);});}
  this.fragments.forEach((g,i)=>{g.style.display=frame.phase==='crack'?'':'none';g.style.opacity=String(1-frame.progress);g.setAttribute('transform',`translate(${(i%2?1:-1)*frame.progress*.15} ${frame.progress*.15})`);});
  if(this.replacement)this.replacement.style.display=replaces?'':'none';
  if(this.missile){this.missile.style.display=frame.phase==='fall'?'':'none';this.missile.setAttribute('transform',`translate(0 ${-3*(1-frame.progress)})`);}if(this.burst){this.burst.style.display=frame.phase==='explosion'?'':'none';this.burst.setAttribute('r',String(.12+frame.progress*(this.effect.fused?1:.6)));}if(this.smoke){this.smoke.style.display=frame.phase==='smoke'?'':'none';this.smoke.style.opacity=String(1-frame.progress);}if(this.target)this.target.style.visibility=replaces?'hidden':'';
  this.raf=requestAnimationFrame(this.tick);
 };
 inspect(){return this.frame?{card:this.effect.card,...this.frame}:null;}
 dispose(){for(const child of this.siblings)child.dispose();cancelAnimationFrame(this.raf);for(const n of this.modified)n.style.visibility='';for(const n of this.tiles)n.classList.remove('development-flash');if(this.target){this.target.classList.remove('development-flash');this.target.style.visibility='';}this.overlay.remove();delete this.svg.dataset.developmentEffect;delete this.svg.dataset.developmentPhase;delete this.svg.dataset.developmentProgress;}
}
