import { canFuse, FUSIONS } from '../rules/gem.ts';
import { DEVELOPMENT_LABELS } from './icons.ts';
import type { Development, DevelopmentPlayEffect } from '../rules/state.ts';

export function playedDevelopment(message:string):Development|null {
 if(/^.+ 使用了冬眠卡：.+ 将在下一回合冬眠。$/.test(message))return 'hibernate';
 let found:Development|null=null,first=Infinity;
 for(const [card,label] of Object.entries(DEVELOPMENT_LABELS) as [Development,string][])if(card!=='victory-point')for(const name of [label.toLowerCase(),card.replaceAll('-',' ')]){const match=new RegExp(` played ${name}(?:[.:]| with | targeting |\\s[+] gem|$)`).exec(message.toLowerCase());if(match&&match.index<first){first=match.index;found=card;}}
 return found;
}

export interface PublicActivityPlayer {
  id: string;
  name?: string;
  resources: number;
  developmentCards: number;
}

export interface PublicActivityState {
  players: readonly PublicActivityPlayer[];
  currentSeat: number;
  turn: number;
  phase: string;
  dice: readonly [number, number] | null;
  victims: readonly string[];
  sleepMarks?: Readonly<Record<string,string>>;
  board: { robberHexId: string; piratePortEdgeId?: string | null };
  roads: Readonly<Record<string,string>>;
  buildings: Readonly<Record<string,{playerId:string;kind:'settlement'|'city'|'ship'}>>;
  playedCards: readonly string[];
  lastDevelopmentEffect?: DevelopmentPlayEffect;
  bank: Readonly<Record<string,number>>;
  deckCount: number;
}

const activePlayer=(state:PublicActivityState)=>state.players[state.currentSeat];
const activeId=(state:PublicActivityState)=>activePlayer(state)?.id ?? 'Unknown player';
const label=(state:PublicActivityState,id:string)=>state.players.find(player=>player.id===id)?.name ?? id;
const resources=(state:PublicActivityState,id:string)=>state.players.find(player=>player.id===id)?.resources ?? 0;
const developmentCards=(state:PublicActivityState,id:string)=>state.players.find(player=>player.id===id)?.developmentCards ?? 0;
const bankSize=(state:PublicActivityState)=>Object.values(state.bank).reduce((sum,count)=>sum+count,0);

export function turnAnnouncement(state:PublicActivityState):string {
  const id=activeId(state);return state.phase==='finished' ? 'Game finished.' : `It’s ${label(state,id)}’s turn.`;
}

export function derivePublicActivity(previous:PublicActivityState|null,next:PublicActivityState):string|null {
  if(!previous)return null;
  const actorId=activeId(previous),actor=label(previous,actorId);

  if(next.playedCards.length>previous.playedCards.length){
    const card=next.playedCards.at(-1);
    const effect=next.lastDevelopmentEffect;
    if(card!=='hibernate' && effect && effect.sequence>(previous.lastDevelopmentEffect?.sequence??0) && effect.card===card && effect.playerId===actorId){
      const detail=effect.resource ? ` with ${effect.resource}` : effect.targetPlayerId ? ` targeting ${label(next,effect.targetPlayerId)}` : '';
      return `${label(next,effect.playerId)} played ${DEVELOPMENT_LABELS[effect.card]}${detail}${effect.fused&&canFuse(effect.card)?' + Gem · '+FUSIONS[effect.card]:''}.`;
    }
    if(card==='hibernate'){
      const previousMarks=previous.sleepMarks??{}, nextMarks=next.sleepMarks??{};
      const targets=Object.entries(nextMarks).filter(([target,caster])=>caster===actorId&&previousMarks[target]!==caster).map(([target])=>target);
      if(targets.length===1)return `${actor} 使用了冬眠卡：${label(next,targets[0])} 将在下一回合冬眠。`;
    }
    if(card)return `${actor} played ${card==='invention' ? DEVELOPMENT_LABELS[card] : card.replaceAll('-',' ')}.`;
  }


  if(next.dice && (!previous.dice || previous.dice[0]!==next.dice[0] || previous.dice[1]!==next.dice[1])){
    const [first,second]=next.dice;
    return `${actor} rolled dice: ${first} + ${second} = ${first+second}.`;
  }

  if(next.board.piratePortEdgeId&&previous.board.piratePortEdgeId!==next.board.piratePortEdgeId){
    return `${actor} moved the pirate. Trading at the occupied port is blocked.`;
  }

  if(previous.board.robberHexId!==next.board.robberHexId){
    return `${actor} moved the robber.`;
  }

  if(previous.phase==='steal' && next.phase!=='steal'){
    const victim=previous.victims.find(id=>resources(next,id)===resources(previous,id)-1);
    return victim ? `${actor} stole 1 card from ${label(previous,victim)}.` : `${actor} stole 1 card.`;
  }

  const previousRoads=new Set(Object.keys(previous.roads));
  const newRoad=Object.entries(next.roads).find(([edgeId,owner])=>!previousRoads.has(edgeId)&&owner===actorId);
  if(newRoad)return `${actor} built a road.`;

  for(const [vertexId,building] of Object.entries(next.buildings)){
    const before=previous.buildings[vertexId];
    if(!before && building.playerId===actorId)return `${actor} built a ${building.kind==='ship'?'ship':'settlement'}.`;
    if(before?.playerId===actorId&&before.kind==='settlement'&&building.playerId===actorId&&building.kind==='city')return `${actor} upgraded a settlement to a city.`;
  }

  if(previous.phase==='action'&&next.phase==='action'&&next.deckCount===previous.deckCount-1&&developmentCards(next,actorId)===developmentCards(previous,actorId)+1){
    return `${actor} bought a development card.`;
  }


  if(previous.phase==='action'&&next.phase==='action'){
    const bankGain=bankSize(next)-bankSize(previous);
    const actorLoss=resources(previous,actorId)-resources(next,actorId);
    if(bankGain===actorLoss && (bankGain===1||bankGain===2||bankGain===3)){
      const rate=bankGain+1;
      if(rate===2)return `${actor} traded 2:1 at a resource port.`;
      if(rate===3)return `${actor} traded 3:1 at a generic port.`;
      return `${actor} traded 4:1 with the bank.`;
    }
  }

  if(previous.phase==='action'&&next.phase==='roll'&&previous.currentSeat!==next.currentSeat){
    return `${actor} ended the turn.`;
  }

  return null;
}
