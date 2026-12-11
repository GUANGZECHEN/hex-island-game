import { legalTargetIds } from './legal.ts';
import { RESOURCES, type GameState, type SetupCommand, type Hand } from './state.ts';
import { effectiveTurnActor, type TurnCommand } from './turn.ts';
import type { EconomyCommand } from './economy.ts';

export const ACTION_WINDOW_MS=60_000;
export const SETUP_BUILDING_WINDOW_MS=90_000;

/** Setup buildings receive extra thinking time; setup roads use the normal clock. */
export function actionWindowMs(state:Pick<GameState,'phase'>):number {
 return state.phase==='setup-settlement'||state.phase==='setup-city'?SETUP_BUILDING_WINDOW_MS:ACTION_WINDOW_MS;
}
export type TurnClockSnapshot={playerId:string;remainingMs:number;paused:boolean};

/** Only the active player is timed, except during simultaneous seven discards,
 * when everyone with an outstanding discard has their own action clock. */
export function clockParticipants(state:GameState,pendingDiscards:Record<string,Hand>={}):string[]{
 if(state.phase==='finished')return [];
 if(state.phase==='discard')return state.players.filter(p=>state.discards[p.id]&&!pendingDiscards[p.id]).map(p=>p.id);
 const active=effectiveTurnActor(state);
 return active?[active]:[];
}

/** Call only after the command succeeds, using the state before it was applied. */
export function effectiveActionResetActors(before:GameState,command:{type:string;playerId:string}):string[] {
 if(['offer','cancel-offer','reject-offer','undo'].includes(command.type))return [];
 if(command.type==='accept-offer')return before.offer?[before.offer.proposer]:[];
 return [command.playerId];
}

/** Deterministic, rule-validated forced progress. The caller (host authority or
 * local game) alone chooses to invoke this after the action clock expires.
 * Existing reducers still validate the generated command. */
export function timeoutCommand(state:GameState,playerId:string):SetupCommand|TurnCommand|EconomyCommand|null {
 if(state.phase==='discard'&&state.discards[playerId]){
  const hand=state.players.find(p=>p.id===playerId)?.hand;
  if(!hand)return null;
  let left=state.discards[playerId];
  const cards=Object.fromEntries(RESOURCES.map(r=>{const count=Math.min(left,hand[r]);left-=count;return [r,count];})) as Hand;
  return left===0?{type:'discard',playerId,cards}:null;
 }
 if(effectiveTurnActor(state)!==playerId)return null;
 if(state.phase==='setup-city'){
  const vertexId=legalTargetIds(state,playerId,'city')[0];
  return vertexId?{type:'place-city',playerId,vertexId}:null;
 }
 if(state.phase==='setup-settlement'){
  const vertexId=legalTargetIds(state,playerId,'settlement')[0];
  return vertexId?{type:'place-settlement',playerId,vertexId}:null;
 }
 if(state.phase==='setup-road'){
  const edgeId=legalTargetIds(state,playerId,'road')[0];
  return edgeId?{type:'place-road',playerId,edgeId}:null;
 }
 if(state.phase==='roll')return {type:'roll',playerId};
 if(state.phase==='robber'){
  const hexId=legalTargetIds(state,playerId,'robber')[0];
  return hexId?{type:'move-robber',playerId,hexId}:null;
 }
 if(state.phase==='pirate'){
  const edgeId=legalTargetIds(state,playerId,'pirate')[0];
  return edgeId?{type:'move-pirate',playerId,edgeId}:null;
 }
 if(state.phase==='steal')return state.victims[0]?{type:'steal',playerId,victimId:state.victims[0]}:null;
 if(state.phase==='free-road')return {type:'stop-free-roads',playerId};
 if(state.phase==='action')return {type:'end-turn',playerId};
 return null;
}

export function remainingClockSeconds(ms:number,windowMs=ACTION_WINDOW_MS):number {
 return Math.max(0,Math.min(windowMs/1000,Math.ceil(ms/1000)));
}

export function formatClockSeconds(seconds:number):string {
 const minutes=String(Math.floor(seconds/60)).padStart(2,'0');
 const remainder=String(seconds%60).padStart(2,'0');
 return `${minutes}:${remainder}`;
}
