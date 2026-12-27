import { boardPlayerRange, boardRequiresShips, type BoardLayout } from '../board/geometry.ts';
import { chooseBalancedMap, qualifies, type BalanceRequest } from '../board/balance.ts';

type Settings={layout:BoardLayout;players:number;ships:boolean;coop:boolean};
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];

/** One picker per editable preview. Only a requested roll may publish a seed. */
export function mapPicker(input:HTMLInputElement,button:HTMLButtonElement,apply:HTMLButtonElement,refresh:()=>void){
 const level=document.createElement('select');
 level.id=input.id+'-balance';
 level.setAttribute('aria-label','Random map balance');
 level.title='Balanced limits opening differences. Competitive uses stricter limits. Random keeps the original shuffle.';
 for(const [text,value] of [['Balanced','balanced'],['Competitive','competitive'],['Random','random']])level.add(new Option(text,value));
 const row=input.closest('.room-map-row')!;
 const note=document.createElement('small');
 note.setAttribute('role','status');
 const label=document.createElement('label');
 label.htmlFor=level.id;label.textContent='Random map balance';
 const seedLabel=document.querySelector('label[for="'+input.id+'"]')!;
 seedLabel.before(label,level);row.after(note);
 let settings:Settings|undefined;
 let key='',worker:Worker|undefined,waiting=false,auto=false,broken=false;
 let pool:number[]=[];
 const stop=()=>{worker?.terminate();worker=undefined;pool=[];};
 function pending(value:boolean){
  waiting=value;
  button.textContent=value?'Choosing…':'Random map';
  button.disabled=value||input.disabled||!settings||settings.players>boardPlayerRange(settings.layout).max;
  apply.toggleAttribute('inert',value);
  apply.setAttribute('aria-busy',String(value));
 }
 function present(seed:number){
  pending(false);
  note.textContent='';
  input.value=String(seed);
  refresh();
 }
 function fail(){
  stop();pending(false);auto=false;
  note.textContent='No matching map found. The seed is unchanged. Try again.';
 }
 function accept(result:ReturnType<typeof chooseBalancedMap>,request:BalanceRequest){
  if(!result||!qualifies(result,request.level)){
   if(waiting)fail();else stop();
   return false;
  }
  if(result.seed!==input.valueAsNumber&&!pool.includes(result.seed)){
   if(waiting)present(result.seed);else pool.push(result.seed);
  }
  return true;
 }
 function fallback(request:BalanceRequest){
  if(!waiting)return;
  const current=key;
  setTimeout(()=>{
   if(!waiting||current!==key)return;
   try{
    const result=chooseBalancedMap(request,random);
    if(!result||result.seed===input.valueAsNumber)fail();else accept(result,request);
   }catch{fail();}
  },0);
 }
 function prepare(){
  if(!settings||!key||worker||pool.length>=5)return;
  const request:BalanceRequest={layout:settings.layout,players:Math.max(2,settings.players),
   ships:settings.ships||boardRequiresShips(settings.layout),level:level.value==='competitive'?'competitive':'balanced'};
  if(broken){fallback(request);return;}
  try{
   const task=new Worker(new URL('../board/balance.worker.ts',import.meta.url),{type:'module'});
   worker=task;
   task.onmessage=event=>{
    if(worker!==task)return;
    if(!accept(event.data,request)||worker!==task)return;
    if(pool.length<5)task.postMessage(request);
    else{task.terminate();worker=undefined;}
   };
   task.onerror=event=>{
    event.preventDefault();
    if(worker!==task)return;
    stop();broken=true;fallback(request);
   };
   task.postMessage(request);
  }catch{stop();broken=true;fallback(request);}
 }
 function roll(){
  if(!settings||input.disabled||button.disabled)return;
  note.textContent='';
  auto=!!key;
  if(!auto){present(random());return;}
  while(pool.length&&pool[0]===input.valueAsNumber)pool.shift();
  if(pool.length)present(pool.shift()!);
  else pending(true);
  prepare();
 }
 function update(next:Settings){
  settings=next;
  const valid=next.players<=boardPlayerRange(next.layout).max;
  const count=Math.max(2,next.players);
  label.hidden=level.hidden=next.coop||input.disabled;
  level.options[0].text=next.players<2?'Balanced · waiting for players':valid?'Balanced · '+count+' players':'Balanced';
  level.options[1].text=next.players<2?'Competitive · waiting for players':valid?'Competitive · '+count+' players':'Competitive';
  button.hidden=input.disabled;
  const nextKey=valid&&!level.hidden&&level.value!=='random'?
   [next.layout,count,next.ships,level.value].join('/'):'';
  if(key===nextKey){pending(waiting);return;}
  key=nextKey;stop();pending(false);note.textContent='';
  if(next.coop||level.value==='random'||input.disabled)auto=false;
  if(auto&&key)roll();else prepare();
 }
 function manual(){
  auto=false;pending(false);note.textContent='';
 }
 input.addEventListener('input',manual);
 level.onchange=()=>{if(settings)update(settings);};
 button.onclick=roll;
 return {update,close(){
  stop();settings=undefined;key='';manual();
  label.hidden=level.hidden=true;button.hidden=true;
 }};
}
