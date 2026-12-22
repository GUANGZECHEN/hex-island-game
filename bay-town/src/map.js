function makeMap(pick){
const q=id=>document.getElementById('hv2-'+id)
const svg=(parent,tag,attrs={},value='')=>{
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 if(value)node.textContent=value;
 parent.appendChild(node);return node;
};
const place=(parent,id,x,y,s=1)=>svg(parent,'use',{href:'#hv2-'+id,transform:'translate('+x+' '+y+') scale('+s+')'});
const names=streets;
const limits=bounds;
const palette=['#227a79','#3267a0','#ae483d','#825889','#a26617','#366e50'];
const roofTiles=['#36817a','#ad5841','#587b85','#bc734b','#49785b','#976244'];
// 折点对准特殊格，地产严格沿直线排列。朝向以整条街为单位。
const points=[[110,440],[420,106],[772,154],[1104,403],[824,812],[465,761]];
const sides=[1,-1,-1,1,-1,-1];
const count=points.length;
const blend=(a,b,t)=>a.map((n,i)=>n*(1-t)+b[i]*t);
const towards=(a,b,d)=>blend(a,b,d/Math.hypot(a[0]-b[0],a[1]-b[1]));
const arms=points.map((p,i)=>[towards(p,points[(i+count-1)%count],35),p,towards(p,points[(i+1)%count],35)]);
const bend=(i,t)=>{let [a,b,c]=arms[i];return blend(blend(a,b,t),blend(b,c,t),t)};
const roads=[],tiles=[],plates=[];

for(let s=0;s<count;s++){
 const z=(s+1)%count,n=limits[s+1]-limits[s],a=arms[s],b=arms[z];
 const d='M'+bend(s,.5)+' Q'+blend(a[1],a[2],.5)+' '+a[2]+' L'+b[0]+' Q'+blend(b[0],b[1],.5)+' '+bend(z,.5);
 const road=svg(q('road'),'path',{d,fill:'none',stroke:palette[s],'stroke-width':51});
 roads.push(road);
 const start=points[s],end=points[z],dx=end[0]-start[0],dy=end[1]-start[1]
 const len=Math.hypot(dx,dy),span=len/n,vec=[dx/len,dy/len],side=sides[s]
 for(let j=0;j<n;j++){
   const i=tiles.length,v=board[i],p=j?blend(start,end,j/n):bend(s,.5)
   const h=v==='医'?[1158,416]:[p[0]+side*65*vec[1],p[1]-side*65*vec[0]]
   tiles.push({p,h,i,s,v,side,span,price:prices[i],vec})
 }
}
const treeLayer=q('trees');
let randomSeed=207;
function rnd(){randomSeed=(randomSeed*16807)%2147483647;return randomSeed/2147483647}
const labels=[[315,318],[595,68],[1016,180],[899,541],[639,853],[201,702]];
const trees=[];
const clusters=[[294,325],[337,298],[481,354],[695,340],[855,325],[941,401],[945,519],[859,613],[688,633],[590,649],[478,573],[359,553],[315,456],[118,573],[1119,658],[1081,226],[543,118],[987,719],[322,774],[772,853],[98,280],[233,144],[869,69],[460,72],[220,550],[345,377],[884,521],[376,86]];
for(const [cx,cy] of clusters){
 for(let j=0;j<26;j++){
  const x=cx+(rnd()-.5)*120,y=cy+(rnd()-.5)*106,sc=.48+rnd()*.48,pine=(y>534||x>890)&&rnd()>.15;
  const my=y-(pine?30:22)*sc;
  if(x<34||x>1165||my<35||my>873)continue;
  if([[x,y+9],[x-15,y],[x+15,y],[x,my]].some(([a,b])=>!q('island').isPointInFill(new DOMPoint(a,b))||q('lagoon').isPointInFill(new DOMPoint(a,b))))continue;
  if(Math.hypot(375-x,371-my)<53||Math.hypot(890-x,432-my)<58||Math.hypot(x-504,y-462)<43)continue;
  if(tiles.some(({p,h,price})=>Math.hypot(p[0]-x,p[1]-my)<57||(price&&Math.abs(h[0]-x)<48&&Math.abs(h[1]-my)<49)))continue;
  if(labels.some(([a,b])=>Math.abs(a-x)<84&&Math.abs(b-my)<49))continue;
  if(trees.some(o=>Math.hypot(x-o.x,my-o.my)<25))continue;
  if(((x-618)/302)**2+((my-465)/131)**2<1||x>1100&&my>377&&my<484||x<120&&my>340&&my<418)continue;
  if(((x-592)/605)**2+((my-462)/463)**2>1.02)continue;
  trees.push({x,y,my,pine,sc});
 }
}
trees.sort((a,b)=>a.y-b.y).forEach(o=>place(treeLayer,o.pine?'pine':'tree',o.x,o.y,o.sc));
const path=roads.map((r,i)=>i===0?r.getAttribute('d'):r.getAttribute('d').slice(r.getAttribute('d').indexOf('Q'))).join(' ')+' Z';
for(const [color,width] of [['#fff1c8',43],['#94795b',39],['#cfb994',36]]){
 svg(q('road'),'path',{d:path,fill:'none',stroke:color,'stroke-width':width});
}

const special={事:['事件','#ac6327'],医:['医院','#b94e49'],卡:['抽卡','#276c98']};
const title=o=>num(o.i)+' · '+names[o.s]+' · '+(o.price?o.price+' 元':special[o.v][0]);
for(const o of tiles){
 const {i,v,s,p:[x,y],h:[hx,hy],price}=o;

 if(price){
  for(const [ink,width] of [['#987e51',16],['#fff0bc',12]]){
   o.entrance=svg(q('links'),'path',{d:'M'+x+' '+y+' L'+hx+' '+hy,fill:'none',stroke:ink,'stroke-width':width});
  }
  const g=svg(q('houses'),'g',{transform:'translate('+hx+' '+hy+')',class:'home spot'});
  o.house=g;
  svg(g,'ellipse',{rx:30,ry:13,cy:14,cx:2,fill:'#497743',opacity:.23});
  o.plot=svg(g,'rect',{x:-o.span/2,y:-29,width:o.span,height:58,transform:'rotate('+Math.atan2(o.vec[1],o.vec[0])*180/Math.PI+')',fill:'#efd29a',stroke:'#99744a','stroke-width':3});
  const cottage=o.cottage=svg(g,'g',{class:'cottage',color:palette[s]});
  const sc=price===1200?.99:price===1000?.92:.84;
  place(cottage,'house',0,0,sc);
  g.addEventListener('click',()=>pick(i));
  svg(g,'title',{},title(o));
 }
 const g=svg(q('cells'),'g',{class:'spot',transform:'translate('+x+' '+y+')'});
 svg(g,'title',{},title(o));o.cell=g;
 o.pad=svg(g,'circle',{class:'pad',r:17.3,'stroke-width':1.8});
 o.text=svg(g,'text',{'text-anchor':'middle',y:6.7,'font-size':price?19:18,'font-weight':700},price?num(i):v);
 g.addEventListener('click',()=>pick(i));
}
for(let s=0;s<count;s++){
 const [x,y]=labels[s];
 const label=svg(q('labels'),'g',{class:'spot',transform:'translate('+x+' '+y+')'});
 const plate=svg(label,'rect',{x:-63,y:-20,width:126,height:40,rx:14,fill:palette[s],stroke:'#fff9d8','stroke-width':2.5});
 svg(label,'text',{class:'name',y:7},names[s]);
 label.addEventListener('click',()=>pick(tiles.find(o=>o.s===s&&o.price).i));
 plates.push(plate);

}


const drawing=q('drawing'),overlay=svg(drawing,'g',{'pointer-events':'none'}),pawns=svg(drawing,'g',{'pointer-events':'none'})
function focus(i,zoom){
 const w=zoom?(innerWidth<620?490:760):1200,h=w*916/1200
 const [x,y]=tiles[i].p
 drawing.setAttribute('viewBox',[Math.max(0,Math.min(1200-w,x-w/2)),Math.max(0,Math.min(916-h,y-h/2)),w,h].join(' '))
}
function draw(g,selected,options=[],range=[]){
 overlay.replaceChildren();pawns.replaceChildren()
 for(const o of tiles){
   const {i,v,price,side}=o,isTarget=options.includes(i),sel=i===selected
   const owner=g?g.owner[i]:-1,owned=owner>=0,lv=g?g.level[i]:1
   const col=owned?pieceColor(g.ps[owner]):palette[o.s]
   const active=range.includes(i)
   o.pad.setAttribute('fill',sel?'#21474c':active?'#ff9d68':isTarget?'#ffdf56':price?'#fff4cf':special[v][1])
   o.pad.setAttribute('stroke',sel?'#ffc437':active?'#b82622':isTarget?'#8b5c18':owned?col:price?'#8b724f':'#fff7dd')
   o.pad.setAttribute('stroke-width',sel||active||owned||isTarget?4:1.8)
   o.text.setAttribute('fill',sel||(!price&&!active&&!isTarget)?'#fffdf1':'#333e38')
   if(price){
     o.entrance.setAttribute('stroke',sel?'#ffd341':owned?col:'#fff1cb')
     o.plot.setAttribute('fill',sel?'#ffce38':'#fff0c9')
     o.plot.setAttribute('stroke',owned?col:'#aa9164')
     o.plot.setAttribute('stroke-width',owned?6:2)
     o.cottage.setAttribute('color',roofTiles[o.s])
     o.cottage.style.display=lv?'':'none'
     o.cottage.setAttribute('transform','translate(0 '+(lv>1?-(lv-1)*6:0)+')')
     if(owned){
       const [x,y]=o.h, tag=svg(overlay,'g',{transform:'translate('+x+' '+y+')'})
       if(!lv){
         const mini=svg(tag,'g',{transform:'translate(-20 -20) scale(.625)'})
         mini.innerHTML=portrait(g.ps[owner].hero)
       }
       if(lv>1){
         for(let f=0;f<lv-1;f++){
           svg(tag,'path',{d:'M-19 '+(8-f*6)+'l14 6 25 -6v6l-25 6-14-6Z',stroke:'#624732',fill:'#ffdea7'})
         }
       }
       svg(tag,'rect',{x:-18,y:lv?7:13,width:36,height:21,rx:7,fill:col,stroke:'#fffde8','stroke-width':2})
       svg(tag,'text',{x:0,y:lv?23:29,'font-size':16,'font-weight':700,'text-anchor':'middle',fill:tokenInk(col)},marks[owner]+(lv||''))
     }
   }
   if(g?.blocks.includes(i)){
     const [x,y]=o.p
     const b=svg(overlay,'g',{transform:'translate('+x+' '+(y-15)+')'})
     svg(b,'rect',{x:-17,y:-9,width:34,height:14,rx:3,fill:'#e85125',stroke:'#803c18','stroke-width':2})
     svg(b,'path',{d:'M-14 3l7-10m3 10 7-10m3 10 7-10',stroke:'#fff6d7','stroke-width':5})
   }
 }
 plates.forEach((r,s)=>r.setAttribute('stroke',s===tiles[selected]?.s?'#ffdc66':'#fff9d8'))
 if(!g)return
 for(const p of g.ps.filter(p=>!p.out).sort((a,b)=>(a.id===g.active)-(b.id===g.active))){
   const list=g.ps.filter(a=>!a.out&&a.pos===p.pos)
   const offset=list.indexOf(p)-(list.length-1)/2
   const [x,y]=tiles[p.pos].p,px=x+offset*28,py=y-27-6*Math.abs(offset)
   const token=svg(pawns,'g',{transform:'translate('+px+' '+py+')','data-id':p.id})
   const col=pieceColor(p)
   svg(token,'path',{d:'M-12 12L'+(x-px)+' '+(y-py)+' 12 12Z',fill:col,stroke:'#fff4d3','stroke-width':2})
   svg(token,'circle',{r:24,fill:'#fff',stroke:col,'stroke-width':4})
   const face=svg(token,'g',{transform:'translate(-21 -21) scale(.65625)'})
   face.innerHTML=portrait(p.hero)
   svg(token,'circle',{cx:17,cy:-17,r:11,fill:col,stroke:'white','stroke-width':1.4})
   svg(token,'text',{x:17,y:-12,fill:tokenInk(col),'font-size':15,'text-anchor':'middle'},marks[p.id])
   if(p.id===g.active)svg(token,'path',{d:'M-10-40H10L0-28Z',fill:'#ffdc59',stroke:'#684215','stroke-width':2})
 }
}
function burst(i){
 const [x,y]=tiles[i].p, a=svg(overlay,'g',{transform:'translate('+x+' '+y+')'})
 const b=svg(a,'g',{class:'missile'})
 svg(b,'path',{d:'M0 0Q-21-24-9-44H9Q21-24 0 0',fill:'#dc4e29',stroke:'#693727','stroke-width':2})
 svg(b,'path',{d:'M-7-44L0-74 8-44M-9-33H9V-22H-9Z',fill:'#ffe179'})
 for(let n=0;n<10;n++){
   const theta=n*Math.PI/5
   svg(a,'circle',{cx:Math.cos(theta)*27,cy:Math.sin(theta)*27,r:23,fill:n%2?'#f07430':'#ffdb55',class:'puff'})
 }
}
return {draw,focus,tiles,burst,trees,roads,labels,palette,roofTiles}
}
