import { robberVictims } from './turn.ts';
import { canFuse, districtTargets, quakeHexes, type SwapMode } from './gem.ts';
import { usesTradeStations } from './trade-stations.ts';
import { createIslandBoard } from '../board/geometry.ts';
import { drawIndex, secureIndex } from './state.ts';
import { updateLongestRoute, applyBuildCommand } from './build.ts';
import { usesHarborPirate, publicVictoryPoints, RESOURCES, type Development, type GameState, type Hand, type Resource } from './state.ts';
import { isHarbor, partnersConnected } from './harbor.ts';
import type { PortType } from '../board/setup.ts';
export type EconomyCommand =
 | { type:'bank-trade'; playerId:string; give:Resource; receive:Resource; rate:2|3|4 }
 | { type:'offer'; playerId:string; id:string; targets:string[]; give:Hand; receive:Hand }
 | { type:'cancel-offer'; playerId:string; id:string }
 | { type:'accept-offer' | 'reject-offer'; playerId:string; id:string }
 | { type:'buy-card'; playerId:string }
 | { type:'play-card'; playerId:string; card:Exclude<Development,'victory-point'>; fused?:true; swapMode?:SwapMode; resources?:Resource[]; resource?:Resource; hexIds?:[string,string]; hexId?:string; vertexId?:string; targetPlayerId?:string; total?:number }
 | { type:'free-road'; playerId:string; edgeId:string }
 | { type:'stop-free-roads'; playerId:string }
 | { type:'claim-victory'; playerId:string };
export function usesDevelopmentCards(state: Pick<GameState,'mode'|'harbor'>): boolean {
 return !(state.mode==='harbor-coop' && state.harbor?.version===3);
}
function ownsTradePort(state:GameState,playerId:string,type:PortType):boolean {
  const blocked=usesHarborPirate(state)?state.board.piratePortEdgeId:undefined;
  return state.board.ports.some(port=>port.edgeId!==blocked&&port.type===type&&port.vertexIds.some(id=>state.buildings[id]?.playerId===playerId));
}
export function bankTradeRate(state:GameState,playerId:string,resource:Resource):2|3|4 {
  if(ownsTradePort(state,playerId,resource))return 2;
  return ownsTradePort(state,playerId,'generic')?3:4;
}
const validResource = (x: unknown): x is Resource => typeof x === 'string' && RESOURCES.includes(x as Resource);
const validHand = (x: Hand) => !!x && Object.keys(x).sort().join(',') === [...RESOURCES].sort().join(',') && RESOURCES.every(r => Number.isInteger(x[r]) && x[r] >= 0);
const handSize = (x: Hand) => RESOURCES.reduce((n,r)=>n+x[r],0);
function transfer(from:Hand,to:Hand,cards:Hand) {
 if (!validHand(cards) || RESOURCES.some(r=>from[r]<cards[r])) throw new Error('Insufficient resources.');
 for(const r of RESOURCES){from[r]-=cards[r];to[r]+=cards[r];}
}
// Bank is a signed ledger, so grants never test its balance.
function grantFromBank(bank:Hand,to:Hand,cards:Hand) {
 for(const r of RESOURCES){bank[r]-=cards[r];to[r]+=cards[r];}
}
function updateArmy(state:GameState) {
 if(isHarbor(state)){state.armyHolder=null;return;}
 const max=Math.max(...state.players.map(p=>p.knights));
 const leaders=state.players.filter(p=>p.knights===max && max>=3);
 state.armyHolder=leaders.length===1?leaders[0].id:leaders.some(p=>p.id===state.armyHolder)?state.armyHolder:null;
}
export function applyEconomyCommand(original:GameState, command:EconomyCommand, secureRandom?:()=>number):GameState {
 let state=structuredClone(original);const player=state.players.find(p=>p.id===command.playerId),active=state.players[state.currentSeat];
 if(!player || state.phase==='finished')throw new Error('Unknown player or finished game.');
 if(player.id===active.id&&state.sleepMarks?.[player.id])throw new Error('A sleeping player cannot take actions.');
 if(!usesDevelopmentCards(state)&&['buy-card','play-card','free-road','stop-free-roads'].includes(command.type))throw new Error('Development cards are unavailable in this game.');
 if(usesTradeStations(state)&&['offer','accept-offer'].includes(command.type))throw new Error('Use a trade station: one resource per partner per turn.');
 if(command.type==='accept-offer' || command.type==='reject-offer') {
  const offer=state.offer;
  if(state.phase!=='action'||!offer||offer.id!==command.id||!offer.targets.includes(player.id)||offer.proposer!==active.id)throw new Error('Offer is stale or not addressed to player.');
  if(isHarbor(state)&&!partnersConnected(state,player.id,active.id))throw new Error('Connect both settlements before trading.');
  if(command.type==='accept-offer'){
   // Check both hands before moving any cards; the first valid recipient wins.
   // Keep rejected/stale offers intact on the authoritative host.
   if(RESOURCES.some(resource=>active.hand[resource]<offer.give[resource]||player.hand[resource]<offer.receive[resource]))
    throw new Error('Insufficient resources to accept this trade.');
   transfer(active.hand,player.hand,offer.give);
   transfer(player.hand,active.hand,offer.receive);
   state.offer=null;
  }
  else {offer.targets=offer.targets.filter(id=>id!==player.id);if(!offer.targets.length)state.offer=null;}
  return state;
 }
 if(player.id!==active.id)throw new Error('Not the active player.');
 if(command.type==='claim-victory') {
  if(isHarbor(state))throw new Error('Supply the ships to win together.');
  if(state.phase==='setup-settlement'||state.phase==='setup-road'||publicVictoryPoints(state,player.id)+player.cards.filter(c=>c.type==='victory-point').length<10)throw new Error('Victory requirements not met.');
  state.phase='finished';state.winner=player.id;state.offer=null;return state;
 }
 if(command.type==='free-road' && state.phase==='free-road') {
  state.phase='action';state=applyBuildCommand(state,{type:'build-road',playerId:player.id,edgeId:command.edgeId,free:true},true);state.freeRoads--;
  state.phase=state.freeRoads>0 && state.players[state.currentSeat].roads>0?'free-road':state.resumePhase!;
  if(state.phase!=='free-road')state.resumePhase=null;
  return state;
 }
 if(command.type==='stop-free-roads' && state.phase==='free-road'){state.phase=state.resumePhase!;state.resumePhase=null;state.freeRoads=0;return state;}
 if(command.type==='play-card' && (state.phase==='roll'||state.phase==='action')) {
  if(state.sleepMarks?.[player.id])throw new Error('A sleeping player cannot play a development card.');
  const special=['gem','equalize-rich','equalize-poor','swap-terrain','earthquake','hibernate','controlled-roll','upgrade','missile'];
  if(special.includes(command.card)&&(!state.rules?.richmanCards||state.mode==='harbor-coop'))throw new Error('Optional development card unavailable.');
  if(command.card==='hibernate'&&(state.richmanDeckVersion??1)>1 || (command.card==='upgrade'||command.card==='missile')&&(state.richmanDeckVersion??1)<2)throw new Error('Card unavailable in this deck version.');
  if(state.playedDevelopment)throw new Error('A development card was already played this turn.');
  const index=player.cards.findIndex(c=>c.type===command.card && c.boughtTurn<state.turn);
  if(index<0)throw new Error('Card unavailable or purchased this turn.');
  const fused=command.fused===true;
  const gemIndex=player.cards.findIndex(c=>c.type==='gem'&&c.boughtTurn<state.turn);
  if((command.card==='gem'||command.fused!==undefined)&&state.richmanDeckVersion!==3)throw new Error('Gem unavailable in this deck.');
  if(command.fused!==undefined&&(!fused||!canFuse(command.card)||gemIndex<0))throw new Error('Invalid Gem combination.');
  if(fused&&command.card==='swap-terrain'?!['terrain','numbers','both'].includes(command.swapMode!):command.swapMode!==undefined)throw new Error('Invalid swap mode.');
  const effect: import('./state.ts').DevelopmentPlayEffect={sequence:state.playedCards.length+(fused?2:1),turn:state.turn,playerId:player.id,card:command.card,...(fused?{fused:true}:{})};
  const recount=(owner:typeof player)=>{owner.settlements=Math.max(0,5-Object.values(state.buildings).filter(b=>b.playerId===owner.id&&b.kind==='settlement').length);};
  if(command.card==='upgrade'&&fused) {
   const target=districtTargets(state,player.id).find(h=>h.hexId===command.hexId);
   if(!target)throw new Error('Cannot upgrade the entire district.');
   const cost=target.vertexIds.length;
   transfer(player.hand,state.bank,{lumber:0,brick:0,wool:0,grain:cost,ore:cost});
   for(const v of target.vertexIds)state.buildings[v].kind='city';
   player.cities-=cost;recount(player);
   effect.vertexIds=target.vertexIds;effect.hexId=target.hexId;effect.targetPlayerId=player.id;
  } else if(command.card==='upgrade'||command.card==='missile') {
   if(typeof command.vertexId!=='string'||!createIslandBoard(state.board.layout,state.board.version).vertices.some(v=>v.id===command.vertexId))throw new Error('Invalid building target.');
   const building=state.buildings[command.vertexId];
   if(!building || (command.card==='upgrade' ? building.kind!=='settlement'||building.playerId!==player.id||player.cities<=0||player.hand.grain<1||player.hand.ore<1 : building.kind!=='city'&&(!fused||building.kind!=='settlement')))throw new Error('Invalid building target or insufficient supply.');
   const owner=state.players.find(p=>p.id===building.playerId);if(!owner)throw new Error('Invalid building owner.');
   effect.vertexId=command.vertexId;effect.targetPlayerId=owner.id;
   if(command.card==='upgrade'){transfer(player.hand,state.bank,{lumber:0,brick:0,wool:0,grain:1,ore:1});building.kind='city';owner.cities--;}
   else {
    if(building.kind==='city'){
     owner.cities++;
     grantFromBank(state.bank,owner.hand,{lumber:0,brick:0,wool:0,grain:fused?2:1,ore:fused||state.richmanDeckVersion!==3?2:1});
    }
    if(fused){delete state.buildings[command.vertexId];updateLongestRoute(state);}
    else building.kind='settlement';
   }
   recount(owner);
  } else if(command.card==='invention') {
   if(!Array.isArray(command.resources)||command.resources.length!==(fused?5:2)||!command.resources.every(validResource))throw new Error(fused?'Choose five resources.':'Choose two resources.');
   const cards=Object.fromEntries(RESOURCES.map(r=>[r,command.resources!.filter(x=>x===r).length])) as Hand;grantFromBank(state.bank,player.hand,cards);
  } else if(command.card==='gem') {
   if(!validResource(command.resource))throw new Error('Choose a resource.');
   player.hand[command.resource]++;state.bank[command.resource]--;
  } else if(command.card==='monopoly'||(command.card==='knight'&&fused)) {
   let resource=command.resource;
   if(command.card==='knight'){
    const hex=state.board.hexes.find(h=>h.hexId===command.hexId);
    if(!hex?.resource||hex.hexId===state.board.robberHexId)throw new Error('Choose a different productive hex.');
    resource=hex.resource;effect.hexId=state.board.robberHexId=hex.hexId;
    player.knights++;updateArmy(state);
   }
   if(!validResource(resource))throw new Error('Choose a resource.');
   effect.resource=resource;
   if(isHarbor(state)){const amount=2;state.bank[resource]-=amount;player.hand[resource]+=amount;}
   else for(const other of state.players)if(other.id!==player.id){player.hand[resource]+=other.hand[resource];other.hand[resource]=0;}
   if(command.card==='knight'){
    state.victims=robberVictims(state,state.board.robberHexId);
    if(state.victims.length){state.resumePhase=state.phase;state.phase='steal';}
   }
  } else if(command.card==='equalize-rich'||command.card==='equalize-poor') {
   const counts=state.players.map(p=>handSize(p.hand)), max=Math.max(...counts), min=Math.min(...counts);
   if(max-handSize(player.hand)>4)throw new Error('Your hand is too far behind to equalize.');
   const draw=(bound:number)=>{const d=secureRandom?secureIndex(secureRandom,bound):drawIndex(state.randomState,bound);state.randomState=d.state??state.randomState;return d.index;};
   for(const p of state.players){
    if(command.card==='equalize-rich')for(let n=handSize(p.hand);n<max;n++){const r=RESOURCES[draw(RESOURCES.length)];p.hand[r]++;state.bank[r]--;}
    else for(let n=handSize(p.hand);n>min;n--){let i=draw(n);for(const r of RESOURCES){if(i<p.hand[r]){p.hand[r]--;state.bank[r]++;break;}i-=p.hand[r];}}
   }
  } else if(command.card==='swap-terrain') {
   if(!Array.isArray(command.hexIds)||command.hexIds.length!==2||command.hexIds[0]===command.hexIds[1])throw new Error('Choose two distinct productive hexes.');
   const a=state.board.hexes.find(h=>h.hexId===command.hexIds![0]),b=state.board.hexes.find(h=>h.hexId===command.hexIds![1]);
   if(!a?.resource||!b?.resource)throw new Error('Choose two distinct productive hexes.');
   effect.hexIds=command.hexIds;
   if(fused)effect.swapMode=command.swapMode;
   if(command.swapMode!=='numbers'){[a.resource,b.resource]=[b.resource,a.resource];[a.terrain,b.terrain]=[b.terrain,a.terrain];}
   if(command.swapMode==='numbers'||command.swapMode==='both')[a.token,b.token]=[b.token,a.token];
  } else if(command.card==='earthquake') {
   const hexes=fused?quakeHexes(state,command.vertexId):createIslandBoard(state.board.layout,state.board.version).hexes.filter(h=>h.id===command.hexId);
   if(!hexes.length)throw new Error('Choose a land hex.');
   if(fused){effect.vertexId=command.vertexId;effect.hexIds=hexes.map(h=>h.id);}
   else effect.hexId=command.hexId;
   effect.roads=[];
   for(const edge of new Set(hexes.flatMap(h=>h.edgeIds))){const owner=state.roads[edge];if(!owner)continue;const victim=state.players.find(p=>p.id===owner);if(!victim)throw new Error('Invalid road owner.');
    effect.roads.push({edgeId:edge,playerId:owner});delete state.roads[edge];victim.roads++;const d=secureRandom?secureIndex(secureRandom,2):drawIndex(state.randomState,2);state.randomState=d.state??state.randomState;const resource=d.index===0?'lumber':'brick';victim.hand[resource]++;state.bank[resource]--;
   }
   updateLongestRoute(state);
  } else if(command.card==='hibernate') {
   if(!command.targetPlayerId||command.targetPlayerId===player.id||!state.players.some(p=>p.id===command.targetPlayerId))throw new Error('Choose another player.');
   effect.targetPlayerId=command.targetPlayerId;state.sleepMarks??={};state.sleepMarks[command.targetPlayerId]=player.id;
  } else if(command.card==='controlled-roll') {
   if(state.phase!=='roll'||![2,3,4,5,9,10,11,12].includes(command.total as number))throw new Error('Choose an allowed total before rolling.');
   state.pendingControlledRoll=command.total;
  } else if(command.card==='knight') {state.resumePhase=state.phase;state.phase=usesHarborPirate(state)?'pirate':'robber';player.knights++;updateArmy(state);}
  else if(command.card==='road-building') { if(player.roads>0){state.resumePhase=state.phase;state.phase='free-road';state.freeRoads=Math.min(fused?4:2,player.roads);} }
  else throw new Error('Invalid card.');
  player.cards.splice(index,1);
  if(fused){player.cards.splice(gemIndex>index?gemIndex-1:gemIndex,1);state.playedCards.push('gem');}
  state.playedCards.push(command.card);state.playedDevelopment=true;state.lastDevelopmentEffect=effect;return state;
 }
 if(state.phase!=='action')throw new Error('Action phase required.');
 if(command.type==='bank-trade') {
  if(!validResource(command.give)||!validResource(command.receive)||command.give===command.receive||![2,3,4].includes(command.rate))throw new Error('Invalid bank trade.');
  if(command.rate===2&&!ownsTradePort(state,player.id,command.give)||command.rate===3&&!ownsTradePort(state,player.id,'generic'))throw new Error('Port unavailable.');
  const give=Object.fromEntries(RESOURCES.map(r=>[r,r===command.give?command.rate:0])) as Hand,receive=Object.fromEntries(RESOURCES.map(r=>[r,r===command.receive?1:0])) as Hand;
  transfer(player.hand,state.bank,give);grantFromBank(state.bank,player.hand,receive);
 } else if(command.type==='offer') {
  if(isHarbor(state)&&(!Array.isArray(command.targets)||command.targets.some(id=>!partnersConnected(state,player.id,id))))throw new Error('Connect both settlements before trading.');
  if(typeof command.id!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(command.id)||!Array.isArray(command.targets)||!command.targets.length||new Set(command.targets).size!==command.targets.length||command.targets.some(id=>id===player.id||!state.players.some(p=>p.id===id))||!validHand(command.give)||!validHand(command.receive)||!handSize(command.give)||!handSize(command.receive)||RESOURCES.some(r=>command.give[r]>player.hand[r]))throw new Error('Invalid offer.');
  state.offer={id:command.id,proposer:player.id,targets:[...command.targets],give:{...command.give},receive:{...command.receive}};
 } else if(command.type==='cancel-offer') {if(state.offer?.id!==command.id)throw new Error('Offer is stale.');state.offer=null;}
 else if(command.type==='buy-card') {
  if(!state.deck.length)throw new Error('Development deck is empty.');
  transfer(player.hand,state.bank,{lumber:0,brick:0,wool:1,grain:1,ore:1});player.cards.push({type:state.deck.shift()!,boughtTurn:state.turn});
 } else throw new Error('Command is not allowed in this phase.');
 return state;
}
