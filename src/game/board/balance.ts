import { boardPlayerRange, boardRequiresShips, createIslandBoard, type BoardLayout } from './geometry.ts';
import { generateBoardSetup, type BoardSetup, type Resource } from './setup.ts';

export interface BalanceRequest { layout:BoardLayout; players:number; ships:boolean; level:'balanced'|'competitive' }
const resources = ['lumber','brick','wool','grain','ore'] as const;
const resourceIndex = (r:Resource|'generic') => resources.findIndex(name=>name===r);
const pips = (n:number|null) => n ? 6-Math.abs(7-n) : 0;
const bitCount = Array.from({length:32},(_,i)=>i.toString(2).split('1').length-1);
const sum = (values:number[]) => values.reduce((a,b)=>a+b,0);

// Cache only immutable geometry. Production, ownership, ports and blocked vertices are per draft.
function geometry(layout:BoardLayout) {
 const board=createIslandBoard(layout);
 const ids=new Map(board.vertices.map((v,i)=>[v.id,i]));
 const touching=board.vertices.map(()=>[] as number[]);
 const adjacent=board.vertices.map((_,i)=>[i]);
 board.hexes.forEach((h,i)=>h.vertexIds.forEach(v=>touching[ids.get(v)!].push(i)));
 for(const {vertexIds:[a,b]} of board.edges){
  adjacent[ids.get(a)!].push(ids.get(b)!);adjacent[ids.get(b)!].push(ids.get(a)!);
 }
 const reach=adjacent.map(near=>[...new Set(near.flatMap(i=>adjacent[i]))].filter(i=>!near.includes(i)));
 const byId=new Map(board.hexes.map((h,i)=>[h.id,i]));
 const neighbors=board.hexes.map(h=>h.neighborIds.map(id=>byId.get(id)!));
 const regions=board.hexes.map(h=>layout==='lakeheart'
  ? Number(Math.max(Math.abs(h.q),Math.abs(h.r),Math.abs(h.q+h.r))<=1)
  : Math.sign(2*h.q+h.r));
 return {ids,touching,adjacent,reach,neighbors,regions};
}
const geometries=new Map<BoardLayout,ReturnType<typeof geometry>>();
function prepare(board:BoardSetup,ships:boolean){
 const {layout,hexes}=board;
 if(!geometries.has(layout))geometries.set(layout,geometry(layout));
 const {ids,touching,adjacent,reach,neighbors,regions}=geometries.get(layout)!;
 const ports=new Int8Array(ids.size).fill(-2);
 for(const port of board.ports)for(const v of port.vertexIds)ports[ids.get(v)!]=resourceIndex(port.type);
 const totals=resources.map(()=>0),counts=resources.map(()=>0),digits=resources.map(()=>new Set<number>());
 const tiles=hexes.map(h=>{
  const r=resourceIndex(h.resource),p=pips(h.token);
  if(r>=0&&h.token){totals[r]+=p;counts[r]++;digits[r].add(h.token);}
  return {r,p,token:h.token};
 });
 const mean=sum(totals)/sum(counts);
 let penalty=0;
 for(let r=0;r<5;r++){
  const expected=mean*counts[r],peak=Math.max(...[...digits[r]].map(pips));
  if(digits[r].size<2||peak<3||totals[r]<Math.ceil(.65*expected)||totals[r]>Math.floor(1.38*expected)
   ||peak>.65*totals[r]||tiles.filter(t=>t.r===r&&t.p===5).length>2)return null;
  penalty+=Math.abs(totals[r]/expected-1);
 }
 // Penalize hot clusters and chains, plus per-tile differences between shores
 // (center versus outer ring on Lakeheart). Preserve each layout's geography.
 const groups=new Map<number,number[]>();
 for(const [i,t] of tiles.entries()){
  if(!t.p)continue;
  const near=neighbors[i];
  if(near.filter(j=>tiles[j].r===t.r).length>=2)penalty+=.45;
  if(t.p>=4&&near.filter(j=>tiles[j].p>=4).length>=3)penalty+=.35;
  if(regions[i]===0&&layout!=='lakeheart')continue;
  if(!groups.has(regions[i]))groups.set(regions[i],[]);
  groups.get(regions[i])!.push(t.p);
 }
 for(const group of groups.values())penalty+=Math.abs(sum(group)/group.length-mean);
 const spots=touching.map((indices,i)=>{
  const vector=[0,0,0,0,0];let mask=0,numbers=0,cards=0;
  for(const j of indices){
   const {r,p,token}=tiles[j];
   if(r<0||!token)continue;
   vector[r]+=p;mask|=1<<r;numbers|=1<<token;cards++;
  }
  const port=ports[i],power=sum(vector);
  if(port>=0&&vector[port]>=8)penalty+=ships?1.8:1.2;
  if(power>=12&&bitCount[mask]===3&&(mask&24)===24)penalty+=.2;
  return {vector,mask,numbers,cards,power,port};
 });
 if(spots.some(s=>s.cards===3&&bitCount[s.mask]===1))return null;
 const best=spots.reduce((i,s,j)=>s.power>spots[i].power?j:i,0);
 const next=Math.max(...spots.map((s,i)=>adjacent[best].includes(i)?0:s.power));
 if(spots[best].power-next>2)return null;
 return {seed:board.seed,spots,adjacent,reach,penalty,ships};
}
type Candidate=NonNullable<ReturnType<typeof prepare>>;
// Production, city, expansion, diversity, trading, development.
const styles=[[1,1,1,1,1],[.8,.8,.9,1.3,1.4],[1.35,1.35,1,.8,.75],[1,1,1,1,1],[1,1,1,1,1],[.8,.8,1.2,1.2,1.2]];
function assess(map:Candidate,players:number){
 const {spots,adjacent,reach,ships}=map;
 const profile=spots.map(s=>styles.map(w=>s.vector.reduce((t,v,i)=>t+w[i]*v,0)));
 const bySeat=new Float64Array(players),production=new Float64Array(players);
 let state=map.seed,spread=0;
 const jitter=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 for(let run=0;run<24;run++){
  const style=run%styles.length,blocked=new Uint8Array(spots.length);
  const picked=new Int16Array(players).fill(-1),second=new Int16Array(players);
  for(let turn=0;turn<2*players;turn++){
   const seat=turn<players?turn:2*players-turn-1;
   const first=spots[picked[seat]];
   let choice=-1,best=-Infinity;
   for(let i=0;i<spots.length;i++){
    if(blocked[i])continue;
    const s=spots[i],extra=s.mask&~(first?.mask??0);
    const match=s.port>=0&&((s.mask|(first?.mask??0))&(1<<s.port));
    const port=s.port===-2?0:(match?1.6:s.port===-1?1:.4)+(ships ? .45 : 0);
    const utility=bitCount[extra]*(style===3?1.9:.65)+port*(style===4?2:1)
      +(first?.numbers&s.numbers?0:.25)+(first?s.cards*.35:0);
    const score=profile[i][style]+(style?utility:0)+jitter()*(style ? .85 : .99);
    if(score>best){choice=i;best=score;}
   }
   if(choice<0)return null;
   for(const j of adjacent[choice])blocked[j]=1;
   if(first)second[seat]=choice;else picked[seat]=choice;
  }
  let low=Infinity,high=0;
  for(let seat=0;seat<players;seat++){
   const a=spots[picked[seat]],b=spots[second[seat]],mask=a.mask|b.mask;
   const income=a.power+b.power;
   if(style===0)production[seat]+=income/4;
   let path=0;
   for(const v of [picked[seat],second[seat]])for(const j of reach[v])if(!blocked[j])path=Math.max(path,spots[j].power);
   const portValue=(p:number)=>p===-2?0:(p===-1?1:Math.min(2.5,(a.vector[p]+b.vector[p])*.26))+(ships ? .65 : 0);
   // Comparable evaluation across strategies. Only the second settlement grants starting cards.
   const value=income+bitCount[mask]+b.cards*.55+((b.mask&3)===3 ? .55 : 0)
    +((mask&24)===24 ? .6 : 0)+Math.max(portValue(a.port),portValue(b.port))+.18*path;
   bySeat[seat]+=value/24;low=Math.min(low,value);high=Math.max(high,value);
  }
  spread+=(high-low)/24;
 }
 const gap=Math.max(...bySeat)-Math.min(...bySeat);
 const relative=gap/(bySeat.reduce((a,b)=>a+b,0)/players);
 const pipGap=Math.max(...production)-Math.min(...production);
 return {seed:map.seed,relative,pipGap,score:relative*100+pipGap+spread+map.penalty};
}

export function evaluateMap(seed:number,request:BalanceRequest){
 const map=prepare(generateBoardSetup(seed,request.layout),request.ships||boardRequiresShips(request.layout));
 return map&&assess(map,request.players);
}
type Rating=NonNullable<ReturnType<typeof assess>>;
export function qualifies(r:Rating,level:BalanceRequest['level']){
 return level==='competitive'?r.relative<=.075&&r.pipGap<=2:r.relative<=.115&&r.pipGap<=2.75;
}

/** A bounded search, independent of dice, deck, seat assignment and private game entropy. */
export function chooseBalancedMap(request:BalanceRequest,random:()=>number){
 const {layout,players,level}=request,{min,max}=boardPlayerRange(layout);
 if(!Number.isInteger(players)||players<min||players>max)throw new RangeError('Invalid player count for this board.');
 const ships=request.ships||boardRequiresShips(layout);

 for(let batch=0;batch<3;batch++){
  const maps:Candidate[]=[];
  for(let i=0;i<50;i++){
   const map=prepare(generateBoardSetup(random(),layout),ships);
   if(map)maps.push(map);
  }
  const eligible:Rating[]=[];
  for(const map of maps.sort((a,b)=>a.penalty-b.penalty).slice(0,10)){
   const r=assess(map,players);
   if(!r)continue;

   if(qualifies(r,level))eligible.push(r);
  }
  if(eligible.length){
   eligible.sort((a,b)=>a.score-b.score);
   return eligible[random()%Math.min(eligible.length,level==='competitive'?2:5)];
  }
 }
 return null;
}
