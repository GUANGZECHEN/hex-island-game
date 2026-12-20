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
