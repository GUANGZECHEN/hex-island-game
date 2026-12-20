import type { GameMode } from '../rules/harbor.ts';
import { boardPlayerRange, boardRequiresShips, isBoardLayout, type BoardLayout } from '../board/geometry.ts';
import { validateOptionalRules, type OptionalRules } from '../rules/optional-rules.ts';

export type LocalBoardChoice = BoardLayout;

export interface LocalRoomSettings {
 readonly mode:GameMode;
 readonly rules:OptionalRules;
 readonly seed: number;
 readonly totalPlayers: number;
 readonly botCount: number;
 readonly boardLayout: BoardLayout;
 readonly ids: readonly string[];
 readonly humanId: string | null;
 readonly botIds: readonly string[];
}

/** Validate once in the local lobby; reuse these immutable selections when restarting a round. */
export function createLocalRoomSettings(seed:number,selectedPlayers:number,botCount:number,mode:GameMode='classic',rules?:OptionalRules,boardChoice:LocalBoardChoice='standard'):LocalRoomSettings {
 if(mode!=='classic'&&mode!=='harbor-coop')throw new Error('Invalid game mode.');
 if(!isBoardLayout(boardChoice))throw new Error('Invalid local board.');
 if(boardChoice!=='standard'&&mode!=='classic')throw new Error('Non-standard boards require Classic mode.');
 const selectedRules=validateOptionalRules(rules);
 if(mode==='harbor-coop'&&(selectedRules.catchUp||selectedRules.ships||selectedRules.richmanCards))throw new Error('Optional Classic rules are not available in Harbor Co-op.');
 if(mode==='harbor-coop'&&(selectedPlayers!==2||botCount>1))throw new Error('Harbor Co-op supports two people, or one person and one bot.');
 if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw new Error('Map seed must be between 0 and 4294967295.');
 if(!Number.isSafeInteger(selectedPlayers)||selectedPlayers<2||selectedPlayers>6)throw new Error('Choose between 2 and 6 players.');
 if(!Number.isSafeInteger(botCount)||botCount<0||botCount>5)throw new Error('Choose between 0 and 5 bots.');
 const totalPlayers=botCount>0?botCount+1:selectedPlayers;
 const boardLayout:BoardLayout=boardChoice;
 const {min,max}=boardPlayerRange(boardLayout);
 if(totalPlayers<min||totalPlayers>max)throw new Error(`${boardLayout==='standard'?'Standard board':boardLayout==='twin-capes'?'Twin Capes':boardLayout==='lakeheart'?'Lakeheart':boardLayout==='expanded-expanded'?'Expanded Expanded':'Expanded board'} supports ${min}–${max} players.`);
 const humanId=botCount>0?'Player 1':null;
 const botIds=Array.from({length:botCount},(_,index)=>botCount===1?'Bot':`Bot ${index+1}`);
 const ids=humanId?(mode==='harbor-coop'?[...botIds,humanId]:[humanId,...botIds]):Array.from({length:totalPlayers},(_,index)=>`Player ${index+1}`);
 return {mode,rules:boardRequiresShips(boardLayout)?{...selectedRules,ships:true}:selectedRules,seed,totalPlayers,botCount,boardLayout,ids,humanId,botIds};
}
