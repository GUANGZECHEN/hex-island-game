import { controlledTotal, gemPlay, earthquakeHex, terrainSwap } from './richman.ts';
import { effectiveTurnActor } from '../rules/turn.ts';
import { chooseHarborBot } from './harbor.ts';
import type { HarborCommand } from '../rules/harbor.ts';
import { publicVictoryPoints, type GameState, type SetupCommand } from '../rules/state.ts';
import type { TurnCommand } from '../rules/turn.ts';
import type { BuildCommand } from '../rules/build.ts';
import type { EconomyCommand } from '../rules/economy.ts';
import {
 affordable,affordableAction,bestCity,bestPiratePort,bestRoad,bestRobberHex,bestSettlement,bestVictim,chooseBankTrade,chooseDiscard,COSTS,
 chooseInventionResources,monopolyResource,savingGoal,shouldPlayKnight,shouldPlayRoadBuilding,tradeOfferWorthAccepting,
} from './strategy.ts';

export type BotCommand = SetupCommand | TurnCommand | BuildCommand | EconomyCommand | HarborCommand;

function playableCards(state:GameState,botId:string){
 const player=state.players.find(item=>item.id===botId);
 if(!player||state.playedDevelopment)return [] as Array<'knight'|'road-building'|'monopoly'|'invention'>;
 return [...new Set(player.cards.filter(card=>card.boughtTurn<state.turn&&card.type!=='victory-point').map(card=>card.type))] as Array<'knight'|'road-building'|'monopoly'|'invention'>;
}

/** Deterministic strategy bot. It uses public board information plus its own private hand, never opponents' hidden resource identities. */
export function chooseBotCommand(state:GameState,botId:string):BotCommand|null {
 if(state.mode==='harbor-coop')return chooseHarborBot(state,botId);
 const player=state.players.find(item=>item.id===botId);
 if(!player||state.phase==='finished')return null;

 if(state.phase==='action'&&state.offer?.targets.includes(botId)&&state.offer.proposer!==botId){
  return {type:tradeOfferWorthAccepting(state,botId)?'accept-offer':'reject-offer',playerId:botId,id:state.offer.id};
 }

 const required=state.discards[botId];
 if(required&&state.phase==='discard')return {type:'discard',playerId:botId,cards:chooseDiscard(state,botId,required)};

 if(effectiveTurnActor(state)!==botId)return null;

 if(state.phase==='setup-settlement'){
  const vertexId=bestSettlement(state,botId,true);return vertexId?{type:'place-settlement',playerId:botId,vertexId}:null;
 }
 if(state.phase==='setup-road'){
  const edgeId=bestRoad(state,botId,true);return edgeId?{type:'place-road',playerId:botId,edgeId}:null;
 }
 if(state.phase==='roll'){const total=state.rules?.richmanCards&&!state.sleepMarks?.[botId]&&!state.playedDevelopment&&player.cards.some(c=>c.type==='controlled-roll'&&c.boughtTurn<state.turn)?controlledTotal(state,botId):null;if(total!==null)return {type:'play-card',playerId:botId,card:'controlled-roll',total};return {type:'roll',playerId:botId};}
 if(state.phase==='robber'){
  const hexId=bestRobberHex(state,botId);return hexId?{type:'move-robber',playerId:botId,hexId}:null;
 }
 if(state.phase==='pirate'){
  const edgeId=bestPiratePort(state,botId);return edgeId?{type:'move-pirate',playerId:botId,edgeId}:null;
 }
 if(state.phase==='steal'){
  const victimId=bestVictim(state);return victimId?{type:'steal',playerId:botId,victimId}:null;
 }
 if(state.phase==='free-road'){
  const edgeId=bestRoad(state,botId,true);
  return edgeId?{type:'free-road',playerId:botId,edgeId}:{type:'stop-free-roads',playerId:botId};
 }
 if(state.phase!=='action')return null;

 if(publicVictoryPoints(state,botId)+player.cards.filter(card=>card.type==='victory-point').length>=10)return {type:'claim-victory',playerId:botId};

 if(state.rules?.richmanCards&&!state.playedDevelopment){
  const combination=gemPlay(state,botId);if(combination)return combination;
  const has=(type:string)=>player.cards.some(c=>c.type===type&&c.boughtTurn<state.turn);
  const sizes=state.players.map(p=>Object.values(p.hand).reduce((a,b)=>a+b,0)),own=Object.values(player.hand).reduce((a,b)=>a+b,0);
  const max=Math.max(...sizes),min=Math.min(...sizes),otherSizes=sizes.filter((_,i)=>state.players[i].id!==botId);
  if(max-own<=4){if(has('equalize-rich')&&max-own>0&&max-own>Math.max(0,...otherSizes.map(n=>max-n)))return {type:'play-card',playerId:botId,card:'equalize-rich'};if(has('equalize-poor')&&otherSizes.some(n=>n-min>own-min))return {type:'play-card',playerId:botId,card:'equalize-poor'};}
  if(has('upgrade')&&player.cities>0&&player.hand.grain>0&&player.hand.ore>0){const vertex=Object.keys(state.buildings).find(v=>state.buildings[v].playerId===botId&&state.buildings[v].kind==='settlement');if(vertex)return {type:'play-card',playerId:botId,card:'upgrade',vertexId:vertex};}
  if(has('missile')){const vertex=Object.keys(state.buildings).find(v=>state.buildings[v].playerId!==botId&&state.buildings[v].kind==='city');if(vertex)return {type:'play-card',playerId:botId,card:'missile',vertexId:vertex};}
  const other=state.players.filter(p=>p.id!==botId&&!state.sleepMarks?.[p.id]).sort((a,b)=>publicVictoryPoints(state,b.id)-publicVictoryPoints(state,a.id)||a.seat-b.seat)[0];if(other&&has('hibernate'))return {type:'play-card',playerId:botId,card:'hibernate',targetPlayerId:other.id};
  const hex=has('earthquake')?earthquakeHex(state,botId):null;if(hex)return {type:'play-card',playerId:botId,card:'earthquake',hexId:hex};
  const hexes=has('swap-terrain')?terrainSwap(state,botId):null;if(hexes)return {type:'play-card',playerId:botId,card:'swap-terrain',hexIds:hexes};
 }
 const playable=playableCards(state,botId);
 if(playable.includes('knight')&&shouldPlayKnight(state,botId))return {type:'play-card',playerId:botId,card:'knight'};
 if(playable.includes('invention')){
  const resources=chooseInventionResources(state,botId);
  if(resources)return {type:'play-card',playerId:botId,card:'invention',resources};
 }
 if(playable.includes('monopoly')){
  const choice=monopolyResource(state,botId);
  if(choice.count>=3||(choice.count>=2&&publicVictoryPoints(state,botId)>=7))return {type:'play-card',playerId:botId,card:'monopoly',resource:choice.resource};
 }
 if(playable.includes('road-building')&&player.roads>0&&shouldPlayRoadBuilding(state,botId))return {type:'play-card',playerId:botId,card:'road-building'};

 const reserve=savingGoal(state,botId);
 if(reserve?.kind==='ship'){
  if(reserve.missing===0)return {type:'build-ship',playerId:botId,vertexId:reserve.targetId};
  const trade=chooseBankTrade(state,botId,reserve.cost);if(trade)return trade;
  return {type:'end-turn',playerId:botId};
 }
 // Once a settlement target is connected and legal, stop extending roads and save for that house.
 if(reserve?.kind==='settlement'){
  if(reserve.missing===0)return {type:'build-settlement',playerId:botId,vertexId:reserve.targetId};
  const readyCity=bestCity(state,botId);
  if(readyCity&&player.cities>0&&affordable(player.hand,COSTS.city))return {type:'build-city',playerId:botId,vertexId:readyCity};
  const trade=chooseBankTrade(state,botId,reserve.cost);if(trade)return trade;
  return {type:'end-turn',playerId:botId};
 }
 // A city that is already affordable is an immediate production upgrade.
 if(reserve?.kind==='city'&&reserve.missing===0)return {type:'build-city',playerId:botId,vertexId:reserve.targetId};

 // Before a settlement is reachable, roads advance the highest-ranked expansion target one edge at a time.
 const road=bestRoad(state,botId);
 if(road&&player.roads>0&&player.hand.lumber>=1&&player.hand.brick>=1)return {type:'build-road',playerId:botId,edgeId:road};

 // If the expansion road is not currently affordable, an existing city remains the next saving priority.
 if(reserve?.kind==='city'){
  const trade=chooseBankTrade(state,botId,reserve.cost);if(trade)return trade;
  return {type:'end-turn',playerId:botId};
 }

 const action=affordableAction(state,botId);
 if(action?.type==='city'&&action.id)return {type:'build-city',playerId:botId,vertexId:action.id};
 if(action?.type==='settlement'&&action.id)return {type:'build-settlement',playerId:botId,vertexId:action.id};
 if(action?.type==='card')return {type:'buy-card',playerId:botId};

 const trade=chooseBankTrade(state,botId);if(trade)return trade;
 return {type:'end-turn',playerId:botId};
}
