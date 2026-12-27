import { chooseBalancedMap, type BalanceRequest } from './balance.ts';

self.onmessage=({data}:MessageEvent<BalanceRequest>)=>{
 const seeds=crypto.getRandomValues(new Uint32Array(160));
 let index=0;
 self.postMessage(chooseBalancedMap(data,()=>seeds[index++]));
};
