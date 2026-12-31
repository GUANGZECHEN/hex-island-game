import { canFuse, quakeHexes } from '../rules/gem.ts';
import { developmentTypes, isDeckVersion } from '../rules/development-stock.ts';
import { validateHarborState } from '../rules/harbor.ts';
import { robberVictims } from '../rules/turn.ts';
import { validateOptionalRules } from '../rules/optional-rules.ts';
import { RESOURCES, type GameState, type Hand } from '../rules/state.ts';
import { boardPlayerRange, createIslandBoard, boardRequiresShips, isBoardLayout, type BoardLayout } from '../board/geometry.ts';
import { generateBoardSetup, GENERATOR_VERSION } from '../board/setup.ts';

export interface AuthorityRecovery {
  version: 1;
  gameId: string;
  revision: number;
  state: GameState;
  pendingDiscards?: Record<string,Hand>;
  clock?: { paused:boolean; remaining:Record<string,number> };
}

export interface RecoverySeat {
  id: string;
  token: string;
  name?: string;
}

export interface SessionRecovery {
  version: 1;
  authority: AuthorityRecovery;
  seats: RecoverySeat[];
  qaTwoPlayers: boolean;
  boardLayout: BoardLayout;
  /** Optional ship preference to restore if the host later switches away from a ship-required map. */
  mainlandShips?: boolean;
}

const idPattern=/^[A-Za-z0-9_-]{1,80}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;

export function recoveryRound(state:GameState):number {
  if(state.turn<=0)return 0;
  return Math.floor((state.turn-1)/state.players.length)+1;
}

/** Seed and generator version fix the map; the robber or legacy pirate position is mutable. */
export function validateSavedBoard(state:GameState, declared?:unknown):BoardLayout {
  const board=state.board,layout=declared??board?.layout??'standard';
  if(!board||!isBoardLayout(layout)||(board.layout!==undefined&&board.layout!==layout))throw new Error('Saved game board layout is invalid.');
  const {min,max}=boardPlayerRange(layout);
  if(!Array.isArray(state.players)||state.players.length<min||state.players.length>max)throw new Error('Saved game player count is invalid.');
  if((state.richmanDeckVersion??1)>=3){
    const original=generateBoardSetup(board.seed,layout,board.version);
    const tokens=(hexes:typeof original.hexes)=>hexes.map(h=>JSON.stringify(h.token)).sort().join('|');
    if(!Array.isArray(board.hexes)||tokens(board.hexes)!==tokens(original.hexes)||original.hexes.some((h,i)=>h.hexId!==board.hexes[i]?.hexId||(h.token===null)!==(board.hexes[i].token===null)))throw new Error('Invalid saved token distribution.');
  }
  if(!boardRequiresShips(layout)&&layout!=='expanded-expanded'){
    if(state.phase==='pirate'||board.piratePortEdgeId!==undefined)throw new Error('Pirate data is only valid on Twin Capes.');
    return layout;
  }
  const boardName=layout==='twin-capes'?'Twin Capes':layout==='lakeheart'?'Lakeheart':'Expanded Expanded';
  if(board.layout!==layout||state.mode==='harbor-coop'||(boardRequiresShips(layout)&&state.rules?.ships!==true)||!Array.isArray(state.victims))
    throw new Error(`Invalid saved ${boardName} rules.`);
  const expected=generateBoardSetup(board.seed,layout,board.version);
  const sameHexes=Array.isArray(board.hexes)&&board.hexes.length===expected.hexes.length&&expected.hexes.every((hex,index)=>{
    const saved=board.hexes[index];
    return saved?.hexId===hex.hexId&&((state.richmanDeckVersion??1)>=3||saved.token===hex.token)&&(state.rules?.richmanCards ? (hex.resource===null ? saved.terrain===hex.terrain&&saved.resource===null : saved.resource!==null) : saved.terrain===hex.terrain&&saved.resource===hex.resource);
  });
  const terrainPairs=(hexes:typeof expected.hexes)=>hexes.map(h=>`${h.terrain}:${h.resource}`).sort().join('|');
  if(state.rules?.richmanCards&&terrainPairs(board.hexes)!==terrainPairs(expected.hexes))throw new Error(`Invalid saved ${boardName} terrain.`);
  const samePorts=Array.isArray(board.ports)&&board.ports.length===expected.ports.length&&expected.ports.every((port,index)=>{
    const saved=board.ports[index];
    return saved?.edgeId===port.edgeId&&saved.type===port.type&&Array.isArray(saved.vertexIds)&&saved.vertexIds.length===2&&
      saved.vertexIds[0]===port.vertexIds[0]&&saved.vertexIds[1]===port.vertexIds[1];
  });
  if(board.version!==expected.version||!sameHexes||!samePorts)throw new Error(`Invalid saved ${boardName} map.`);
  if(layout==='twin-capes'&&board.version===GENERATOR_VERSION){
    if(board.robberHexId!==''||state.phase==='robber'||state.phase==='steal'||state.victims.length||
       !expected.ports.some(port=>port.edgeId===board.piratePortEdgeId))throw new Error('Invalid saved legacy pirate harbor.');
  }else{
    if(board.piratePortEdgeId!==undefined||state.phase==='pirate'||!expected.hexes.some(hex=>hex.hexId===board.robberHexId))
      throw new Error(`Invalid saved ${boardName} robber position.`);
    const eligible=state.phase==='steal'?robberVictims(state,board.robberHexId):[];
    if((state.phase==='steal'&&!eligible.length)||eligible.length!==state.victims.length||eligible.some(id=>!state.victims.includes(id)))
      throw new Error(`Invalid saved ${boardName} robber victims.`);
  }
  return layout;
}

/** Reject corrupted pending effects before restoring an authority checkpoint. */
export function validateDevelopmentMetadata(state:GameState):void {
 if(state.richmanDeckVersion!==undefined&&!isDeckVersion(state.richmanDeckVersion))throw new Error('Invalid deck version.');
 if((state.richmanDeckVersion??1)>=2&&state.sleepMarks&&Object.keys(state.sleepMarks).length)throw new Error('Invalid v2 hibernation marks.');
 const rich=!!state.rules?.richmanCards&&state.mode!=='harbor-coop';
 if(state.richmanDeckVersion!==undefined&&!rich)throw new Error('Invalid deck version for rules.');
 const allowed=developmentTypes(rich,state.richmanDeckVersion??1);
 if(!Array.isArray(state.playedCards)||state.playedCards.some(card=>!allowed.includes(card)))throw new Error('Invalid played development card.');
 const e=state.lastDevelopmentEffect;
 if(e!==undefined){
  const extras:Record<string,string[]>={gem:[],monopoly:['resource'],'swap-terrain':['hexIds'],earthquake:['hexId','roads'],upgrade:['vertexId','targetPlayerId'],missile:['vertexId','targetPlayerId'],hibernate:['targetPlayerId'],knight:[],invention:[],'road-building':[],'equalize-rich':[],'equalize-poor':[],'controlled-roll':[]};
  const invalid=()=>{throw new Error('Invalid development effect target.');};
  if(!e||!Object.hasOwn(extras,e.card))invalid();
  if(e.fused!==undefined){
   if(e.fused!==true||!allowed.includes('gem')||!canFuse(e.card)||state.playedCards[e.sequence-2]!=='gem')invalid();
   extras.knight=['resource','hexId'];extras.earthquake=['vertexId','hexIds','roads'];
   extras.upgrade=['hexId','vertexIds','targetPlayerId'];extras['swap-terrain'].push('swapMode');
   extras[e.card].push('fused');
  }
  const fields=extras[e.card];const keys=['sequence','turn','playerId','card',...fields].sort().join(',');
  if(Object.keys(e).sort().join(',')!==keys||!Number.isSafeInteger(e.sequence)||e.sequence!==state.playedCards.length||state.playedCards[e.sequence-1]!==e.card||!Number.isSafeInteger(e.turn)||e.turn<0||e.turn>state.turn||!state.players.some(p=>p.id===e.playerId))throw new Error('Invalid development effect.');
  const geometry=createIslandBoard(state.board.layout,state.board.version);
  if((e.card==='upgrade'&&e.targetPlayerId!==e.playerId)||(!e.fused&&(e.card==='upgrade'||e.card==='missile')&&e.vertexId&&state.buildings[e.vertexId]&&state.buildings[e.vertexId].playerId!==e.targetPlayerId))throw new Error('Invalid development effect owner.');
  if(fields.includes('resource')&&!['lumber','brick','wool','grain','ore'].includes(e.resource!)||
     fields.includes('targetPlayerId')&&!state.players.some(p=>p.id===e.targetPlayerId)||
     fields.includes('vertexId')&&!geometry.vertices.some(v=>v.id===e.vertexId)||
     fields.includes('hexId')&&!geometry.hexes.some(h=>h.id===e.hexId))invalid();
  if(e.card==='swap-terrain'&&(!Array.isArray(e.hexIds)||e.hexIds.length!==2||e.hexIds[0]===e.hexIds[1]||e.hexIds.some(id=>!state.board.hexes.some(h=>h.hexId===id&&h.resource))||e.fused&&!['terrain','numbers','both'].includes(e.swapMode!)))invalid();
  if(e.card==='knight'&&e.fused&&!state.board.hexes.some(h=>h.hexId===e.hexId&&h.resource===e.resource))invalid();
  if(e.card==='upgrade'&&e.fused){
   const hex=geometry.hexes.find(h=>h.id===e.hexId)!;
   if(!Array.isArray(e.vertexIds)||!e.vertexIds.length||new Set(e.vertexIds).size!==e.vertexIds.length||e.vertexIds.some(id=>!hex.vertexIds.includes(id)||state.buildings[id]?.kind!=='city'||state.buildings[id].playerId!==e.playerId))invalid();
  }
  if(e.card==='earthquake'){
   const hexes=e.fused?quakeHexes(state,e.vertexId):geometry.hexes.filter(h=>h.id===e.hexId);
   if(e.fused&&JSON.stringify(e.hexIds)!==JSON.stringify(hexes.map(h=>h.id)))invalid();
   const edges=new Set(hexes.flatMap(h=>h.edgeIds));
   if(!Array.isArray(e.roads)||e.roads.some(r=>!r||Object.keys(r).sort().join(',')!=='edgeId,playerId'||!state.players.some(p=>p.id===r.playerId)||!edges.delete(r.edgeId)))invalid();
  }
 }
}

export function validateRichmanState(state:GameState):void {
 validateDevelopmentMetadata(state);
 const allowed=developmentTypes(!!state.rules?.richmanCards&&state.mode!=='harbor-coop',state.richmanDeckVersion??1);
 if(!Array.isArray(state.deck)||state.deck.some(card=>!allowed.includes(card))||state.players.some(p=>!Array.isArray(p.cards)||p.cards.some(card=>!card||!allowed.includes(card.type))))throw new Error('Invalid saved development card.');
 const marks=state.sleepMarks;
 if(marks!==undefined){
  if(!marks||typeof marks!=='object'||Array.isArray(marks))throw new Error('Invalid saved hibernation marks.');
  if((state.richmanDeckVersion??1)>=2&&Object.keys(marks).length)throw new Error('Invalid v2 hibernation marks.');
  const ids=new Set(state.players.map(p=>p.id));
  for(const [target,caster] of Object.entries(marks))if(!state.rules?.richmanCards||state.mode==='harbor-coop'||!ids.has(target)||typeof caster!=='string'||!ids.has(caster)||target===caster)throw new Error('Invalid saved hibernation marks.');
 }
 if(state.pendingControlledRoll!==undefined&&(!allowed.includes('controlled-roll')||!state.rules?.richmanCards||state.mode==='harbor-coop'||state.phase!=='roll'||!state.playedDevelopment||!!marks?.[state.players[state.currentSeat]?.id]||![2,3,4,5,9,10,11,12].includes(state.pendingControlledRoll)))throw new Error('Invalid saved controlled roll.');
}

/** A reconnect may replay aggregate gains, but never another player's hand or resource types. */
export function validateSavedRollPayout(state:GameState):void {
  const payout=state.lastRollPayout;
  if(payout===undefined)return;
  const ids=state.players.map(p=>p.id);
  if(!payout||Object.keys(payout).sort().join(',')!=='dice,gains,playerId,turn'||
     !Number.isSafeInteger(payout.turn)||payout.turn<0||payout.turn>state.turn||!ids.includes(payout.playerId)||
     !Array.isArray(payout.dice)||payout.dice.length!==2||payout.dice.some(n=>!Number.isInteger(n)||n<1||n>6)||
     !payout.gains||typeof payout.gains!=='object'||Array.isArray(payout.gains)||Object.keys(payout.gains).length!==ids.length||
     ids.some(id=>!Object.hasOwn(payout.gains,id)||!Number.isSafeInteger(payout.gains[id])||payout.gains[id]<0))
    throw new Error('Invalid saved roll payout.');
}

export function parseSessionRecovery(value:unknown):SessionRecovery {
  const x=value as Partial<SessionRecovery>|null;
  if(!x||x.version!==1||typeof x.qaTwoPlayers!=='boolean'||!x.authority||!Array.isArray(x.seats))throw new Error('Invalid saved game.');
  const authority=x.authority as Partial<AuthorityRecovery>;
  if(authority.version!==1||typeof authority.gameId!=='string'||!idPattern.test(authority.gameId)||!Number.isSafeInteger(authority.revision)||Number(authority.revision)<0||!authority.state||authority.state.version!==1)throw new Error('Invalid saved game.');
  const state=authority.state as GameState;validateHarborState(state);
  const boardLayout=validateSavedBoard(state,x.boardLayout);
  validateSavedRollPayout(state);
  validateRichmanState(state);
  if(x.mainlandShips!==undefined&&(!boardRequiresShips(boardLayout)||typeof x.mainlandShips!=='boolean'))throw new Error('Invalid saved board ship preference.');
  const rules=validateOptionalRules(state.rules);
  if(state.mode==='harbor-coop'&&(rules.catchUp||rules.ships||rules.richmanCards))throw new Error('Optional Classic rules conflict with Harbor mode.');
  if(Object.values(state.buildings).some(b=>b.kind==='ship')&&!rules.ships)throw new Error('Saved ships rule is disabled.');
  const reward=state.catchUpReward;
  if(reward){
    const gains=reward.gains;
    if(!rules.catchUp||!Number.isSafeInteger(reward.turn)||!(reward.turn===state.turn&&state.players[state.currentSeat]?.id===reward.playerId || reward.turn===state.turn-1&&state.lastRollPayout?.turn===reward.turn&&state.lastRollPayout.playerId===reward.playerId)||
       !Array.isArray(state.dice)||state.dice.length!==2||state.dice.some(d=>!Number.isInteger(d)||d<1||d>6)||
       !(state.phase==='roll'&&reward.turn===state.turn-1)&&!['discard','robber','pirate','steal','action','free-road','finished'].includes(state.phase)||
       !gains||typeof gains!=='object'||Array.isArray(gains)||
       Object.keys(gains).sort().join(',')!==[...RESOURCES].sort().join(',')||
       RESOURCES.some(r=>!Number.isSafeInteger(gains[r])||gains[r]<0||gains[r]>1)||
       RESOURCES.reduce((sum,r)=>sum+gains[r],0)<1||RESOURCES.reduce((sum,r)=>sum+gains[r],0)>2)
      throw new Error('Invalid saved catch-up award.');
  }
  if(x.seats.length!==state.players.length)throw new Error('Saved game player count is invalid.');
  for(let i=0;i<x.seats.length;i++){
    const seat=x.seats[i] as RecoverySeat;
    if(!seat||seat.id!==state.players[i].id||typeof seat.token!=='string')throw new Error('Saved game seat mapping is invalid.');
    if(seat.name!==undefined&&(typeof seat.name!=='string'||seat.name.trim().length<1||seat.name.trim().length>20))throw new Error('Saved player nickname is invalid.');
    if(i===0){if(seat.token!=='')throw new Error('Saved host seat is invalid.');}
    else if(!tokenPattern.test(seat.token))throw new Error('Saved guest seat is invalid.');
  }
  const result=structuredClone(x as SessionRecovery);result.boardLayout=boardLayout;result.authority.state.board.layout=boardLayout;return result;
}
