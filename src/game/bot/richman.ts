import { districtTargets } from '../rules/gem.ts';
import type { EconomyCommand } from '../rules/economy.ts';
import { publicVictoryPoints } from '../rules/state.ts';
import { monopolyResource, shouldPlayRoadBuilding } from './strategy.ts';
import { createIslandBoard } from '../board/geometry.ts';
import { calculateDiceProduction } from '../rules/turn.ts';
import { RESOURCES, type GameState, type Resource } from '../rules/state.ts';
import { PIPS, productionProfile, savingGoal } from './strategy.ts';

/** These policies use public board data, public hand counts and the bot's own hand. */
export function controlledTotal(state:GameState,id:string):number|null {
 const totals=[2,3,4,5,9,10,11,12];let best:number|null=null,bestScore=0;
 for(const total of totals){const gains=calculateDiceProduction(state,total);const own=RESOURCES.reduce((n,r)=>n+gains[id][r],0);const opponents=state.players.filter(p=>p.id!==id).map(p=>RESOURCES.reduce((n,r)=>n+gains[p.id][r],0));const score=own-Math.max(0,...opponents)*.5;if(own>0&&score>bestScore){bestScore=score;best=total;}}
 return best;
}
export function earthquakeHex(state:GameState,id:string):string|null {
 let result:string|null=null,best=0;
 for(const hex of createIslandBoard(state.board.layout,state.board.version).hexes){let score=0;for(const edge of hex.edgeIds){const owner=state.roads[edge];if(owner)score+=owner===id?-1:1;}if(score>best){best=score;result=hex.id;}}
 return result;
}
export function terrainSwap(state:GameState,id:string):[string,string]|null {
 const player=state.players.find(p=>p.id===id)!;const profile=productionProfile(state,id);const goal=savingGoal(state,id)?.cost;
 const weight=(r:Resource)=>(1+Math.max(0,(goal?.[r]??1)-player.hand[r]))/(1+player.hand[r]+profile[r]/5);
 const geometry=createIslandBoard(state.board.layout,state.board.version);const tiles=state.board.hexes.filter(h=>h.resource&&h.token&&h.hexId!==state.board.robberHexId);
 const output=(hexId:string,token:number)=>{const h=geometry.hexes.find(h=>h.id===hexId)!;return (PIPS[token]??0)*h.vertexIds.reduce((n,v)=>{const b=state.buildings[v];return n+(b?.playerId===id?(b.kind==='city'?2:1):0);},0);};
 let result:[string,string]|null=null,best=0;
 for(let i=0;i<tiles.length;i++)for(let j=i+1;j<tiles.length;j++){const a=tiles[i],b=tiles[j];if(a.resource===b.resource)continue;const score=(output(a.hexId,a.token!)-output(b.hexId,b.token!))*(weight(b.resource!)-weight(a.resource!));if(score>best+1e-9){best=score;result=[a.hexId,b.hexId];}}
 return result;
}

/** Score combinations without inspecting any opponent's private cards. */
export function gemPlay(state:GameState,id:string):EconomyCommand|null {
 const self=state.players.find(p=>p.id===id)!;
 const has=(type:string)=>self.cards.some(c=>c.type===type&&c.boughtTurn<state.turn);
 if((state.richmanDeckVersion??1)<3||!has('gem'))return null;
 const play={type:'play-card',playerId:id,fused:true} as const;
 if(has('upgrade')){
  const district=districtTargets(state,id).sort((a,b)=>b.vertexIds.length-a.vertexIds.length)[0];
  if(district&&district.vertexIds.length>=2)return {...play,card:'upgrade',hexId:district.hexId};
 }
 if(has('missile')){
  const targets=Object.entries(state.buildings).filter(([,b])=>b.playerId!==id&&b.kind!=='ship');
  const score=(b:GameState['buildings'][string])=>publicVictoryPoints(state,b.playerId)+(b.kind==='city'?1:0);
  targets.sort(([,a],[,b])=>score(b)-score(a));
  if(targets.length)return {...play,card:'missile',vertexId:targets[0][0]};
 }
 if(has('invention'))return {...play,card:'invention',resources:['grain','grain','ore','ore','ore']};
 const geometry=createIslandBoard(state.board.layout,state.board.version);
 if(has('knight')){
  const choice=monopolyResource(state,id);
  const tiles=state.board.hexes.filter(h=>h.resource===choice.resource&&h.hexId!==state.board.robberHexId);
  const score=(h:typeof tiles[number])=>geometry.hexes.find(t=>t.id===h.hexId)!.vertexIds.reduce((n,v)=>{
   const b=state.buildings[v];return n+(b?(b.playerId===id?-2:1):0);
  },0);
  tiles.sort((a,b)=>score(b)-score(a));
  if(tiles.length&&(choice.count>=2||score(tiles[0])>0))return {...play,card:'knight',hexId:tiles[0].hexId};
 }
 if(has('earthquake')){
  let best=1,target='';
  for(const v of geometry.vertices){
   const edges=new Set(geometry.hexes.filter(h=>h.vertexIds.includes(v.id)).flatMap(h=>h.edgeIds));
   let score=0;for(const edge of edges)if(state.roads[edge])score+=state.roads[edge]===id?-2:1;
   if(score>best){best=score;target=v.id;}
  }
  if(target)return {...play,card:'earthquake',vertexId:target};
 }
 if(has('road-building')&&self.roads>=3&&shouldPlayRoadBuilding(state,id))return {...play,card:'road-building'};
 if(has('swap-terrain')){
  const owned=state.board.hexes.filter(t=>t.token&&geometry.hexes.find(h=>h.id===t.hexId)!.vertexIds.some(v=>state.buildings[v]?.playerId===id));
  const low=owned.sort((a,b)=>PIPS[a.token!]-PIPS[b.token!])[0];
  const high=state.board.hexes.find(t=>t.token&&PIPS[t.token]===5&&!owned.includes(t));
  if(low&&high&&PIPS[low.token!]<=2)return {...play,card:'swap-terrain',swapMode:'numbers',hexIds:[low.hexId,high.hexId]};
 }
 const cost=savingGoal(state,id)?.cost;
 const missing=cost?RESOURCES.filter(r=>cost[r]>self.hand[r]):[];
 if(cost&&missing.length===1&&cost[missing[0]]===self.hand[missing[0]]+1)return {type:'play-card',playerId:id,card:'gem',resource:missing[0]};
 return null;
}
