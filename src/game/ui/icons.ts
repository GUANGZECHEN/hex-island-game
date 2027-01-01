import { illustratedIcon, RESOURCE_NAMES } from './tabletop-art.ts';
import { illustratedDevelopmentIcon } from './development-art.ts';
import type { Development, Resource } from '../rules/state.ts';

/** Original, small line icons shared by the board, hand, ports and costs. */
export const RESOURCE_PATHS: Readonly<Record<Resource, string>> = {
  lumber: 'M12 2 5 10h3l-4 5h6v5h4v-5h6l-4-5h3L12 2Z',
  brick: 'M3 6h18v12H3zM3 12h18M9 6v6m6 0v6',
  wool: 'M7 18.5c-2.5 0-4.5-1.9-4.5-4.3 0-1.6.9-3 2.3-3.8-.1-.4-.2-.8-.2-1.2 0-2.3 1.9-4.2 4.2-4.2 1 0 1.9.3 2.6.9A4.8 4.8 0 0 1 15 4.5c2.6 0 4.7 2.1 4.7 4.7v.3c1.2.7 1.9 2 1.9 3.5 0 2.3-1.9 4.2-4.2 4.2-.6 0-1.2-.1-1.7-.4-.8 1.1-2.1 1.7-3.5 1.7-.9 0-1.8-.3-2.5-.8-.7.5-1.7.8-2.7.8Z',
  grain: 'M12 21V3m0 14-4-3m4 0 4-3m-4 0L8 8m4 0 4-3',
  ore: 'm4 17 3-9 5-4 5 3 3 10-4 3H8Zm3-9 5 3 5-4m-5 4v9',
};
export const BOARD_RESOURCE_PATHS = Object.freeze(RESOURCE_PATHS);
export const BOARD_BUILDING_PATHS = {
  settlement: {
    shell: 'M3 11 12 4l9 7v10H3V11Z',
    accent: 'M2 11 12 3l10 8M17 8V5h3v6',
    detail: 'M9 21v-6h6v6M6.5 12.5h2.5v2.5H6.5zM15 12.5h2.5v2.5H15z',
  },
  city: {
    shell: 'M3 12h18v9H3v-9ZM7 12V8h10v4M9 8V4h6v4',
    accent: 'M2 12l4-4h2M16 8h2l4 4M12 4V2m0 0 2 1M12 2l-2 1',
    detail: 'M10.2 6h3.6M12 6v1.3M8 15h2v2H8zM14 15h2v2h-2zM11 21v-4h2v4',
  },
} as const;
export const DESERT_PATH = 'M3 18c3-4 6-4 9 0 2-3 5-4 9-1M3 21c3-3 6-3 9 0 2-2 5-3 9-1M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M9 2v2M9 10v2M4 7H2m14 0h-2M5.5 3.5 4 4m3-4-4 4';

export const ACTION_PATHS = {
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 5h.01M12 12h.01M17 16h.01',
  ship: 'M3 16l3 4h12l3-4H3Zm8-11v11m0-11 8 8h-8V5Z',
  pirate: 'M5 21V3h14l-2 4 2 4H5m5-6 4 4m0-4-4 4',
  road: 'M4 20 9 4m6 0 5 16M10 17h4m-3-5h2m-1-4h.01',
  settlement: 'M3 11 12 3l9 8M5 10v10h14V10M10 20v-6h4v6',
  city: 'M3 20V9l5-4 5 4v11m0-8 4-3 4 3v8M7 12h2m-2 4h2m8-1h1',
  card: 'M6 3h12v18H6zM9 7h6m-6 4h6m-6 4h4',
  hand: 'M5 5h12v15H5zM8 2h11v15',
  trade: 'M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4',
  victory: 'M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z',
  end: 'M4 12h14m-5-5 5 5-5 5M20 5v14',
} as const;
export type ActionIcon = keyof typeof ACTION_PATHS;
export const DEVELOPMENT_LABELS: Readonly<Record<Development,string>> = {
  knight:'Knight',
  'road-building':'Road Building',
  invention:'Invention',
  monopoly:'Monopoly',
  gem:'Gem', 'victory-point':'Victory Point',
  'equalize-rich':'Equalize Rich', 'equalize-poor':'Equalize Poor', 'swap-terrain':'Swap Terrain', earthquake:'Earthquake', upgrade:'Upgrade', missile:'Missile', hibernate:'Hibernate', 'controlled-roll':'Controlled Roll',
};
export const DEVELOPMENT_PATHS: Readonly<Record<Development,string>> = {
  knight:'M7 21h10M8 18h8l-1-7 3-3-4-5-6 3-2 5 3 3-1 7Z',
  'road-building':ACTION_PATHS.road,
  invention:'M9 18h6m-5 3h4m-6-9a4 4 0 1 1 8 0c0 2-2 3-2 5h-4c0-2-2-3-2-5Z',
  monopoly:'M4 8l4 4 4-7 4 7 4-4-2 11H6L4 8Z',
  gem:'M3 9l5-6h8l5 6-9 12L3 9h18M8 3l-1 6 5 12 5-12-1-6M7 9l5-6 5 6', 'victory-point':ACTION_PATHS.victory,
  'equalize-rich':'M3 18h18M6 15V9m6 6V5m6 10v-4', 'equalize-poor':'M3 18h18M6 15v-3m6 3V9m6 6V5', 'swap-terrain':'M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4', earthquake:'M4 20 9 5l3 6 3-4 5 13M3 20h18', upgrade:'M4 20h16M6 20V10l6-6 6 6v10M12 15V8m-3 3 3-3 3 3', missile:'M12 3c4 3 5 7 4 11l-4 3-4-3C7 10 8 6 12 3ZM9 17l-2 4m8-4 2 4M12 8v3', hibernate:'M5 17V8m0 6h14v3M8 14v-4h5a6 6 0 0 1 6 4M16 5h5l-5 4h5', 'controlled-roll':ACTION_PATHS.dice,
};

export function developmentHelp(card:Development, pirate=false, coop=false,version=1):string {
 const gems=version>=3;
 const effects:Record<Development,string> = {
  gem:version===4?'每人开局额外获赠1张宝石，首次掷骰前即可使用。可单独自选1张资源，或与骑士、道路建设、发明、换地、地震、飞弹中的一张合成。':'单独使用可自选1张资源。也可与骑士、道路建设、发明、换地、地震、升级或飞弹同时打出，消耗两张牌，发动强化效果。',
  knight: pirate ? '将海盗移到另一个港口；该港口的贸易比率关闭。' : coop ? '将盗贼移到另一个六边形。' : '移动盗贼，选择一名符合条件的对手并随机窃取其一张资源牌。',
  'road-building':'免费建造最多两条道路。',
  invention:'从银行选择任意两张资源牌（可相同）。',
  monopoly:coop ? '选择一种资源，从银行拿取两张。' : '选择一种资源，从每名对手处拿走其全部该资源。',
  'equalize-rich':'若你的资源手牌比全场最多者少不超过4张，所有玩家都从银行随机补资源牌至全场最多资源手牌数（以使用前为准）。',
  'equalize-poor':'若你的资源手牌比全场最多者少不超过4张，所有玩家随机弃资源牌至全场最少资源手牌数（以使用前为准）。',
  'swap-terrain':'永久交换两个产资源地块的资源类型；数字和棋子保持原位。',
  earthquake:'选择一个陆地六边形，摧毁其边界上的全部道路；每条被摧毁的道路向其所有者返还一张随机木材或砖块。',
  upgrade:'支付1张小麦和1张矿石，选择自己的一个村庄，将其升级为城市；须有可用城市棋子。',
  missile:gems?'选择任意城市降为村庄，所有者获得1张小麦和1张矿石，允许暂时超出村庄上限。':'选择任意一个城市（包括自己的），将其变为该城市所有者的村庄；该玩家立即获得1张小麦和2张矿石。即使村庄棋子不足也可执行。',
  hibernate:'选择另一名玩家：其下一回合仍正常掷骰并结算产出，但随后跳过行动。若掷出7，仍按通常规则弃牌；由施放者选择盗贼目的地，系统从该地合法目标中随机选择一名受害者，并将随机1张资源牌交给冬眠玩家。',
  'controlled-roll':'在你掷骰前，选择2、3、4、5、9、10、11或12；随后按所选总点数完成掷骰。',
  'victory-point':coop ? '隐藏的1点胜利点；合作模式的胜利由订单完成情况决定。' : '隐藏的1点胜利点；你在自己的回合宣告胜利时计入。',
 };
 const boosts:Partial<Record<Development,string>>={
  knight:'移动盗贼至其他产资源地块，收走所有对手的该类资源，再从该地一名有牌的对手处随机偷1张。骑士数加1。',
  'road-building':'免费修建最多4条道路。',invention:'自选5张资源，可重复。',
  'swap-terrain':'任选两个产资源地块，可交换数字、资源或两者。允许6和8相邻。',
  earthquake:'选一个顶点，震毁相邻所有陆地上的道路，每条路只赔偿一次。',
  upgrade:'选择一块地，每座己方村庄支付1麦1矿，必须一次全部升级并有足够城市棋子。',
  missile:'核弹彻底摧毁一座建筑。村庄无赔偿，城市赔偿2麦2矿。道路保留。',
 };
 return effects[card] + (gems&&boosts[card]?' 💎 '+boosts[card]:'') + (card==='victory-point' ? '' : card==='controlled-roll' ? '只能在自己的掷骰前使用。' : '只能在自己的掷骰或行动阶段使用。');
}
let helpId=0;
if(typeof window!=='undefined'){const clearHelp=()=>document.querySelectorAll('.development-tooltip').forEach(node=>node.remove());window.addEventListener('resize',clearHelp);window.addEventListener('scroll',clearHelp,true);}
export function attachDevelopmentHelp(element:HTMLElement,card:Development,pirate=false,coop=false,version=1) {
 const help=document.createElement('span');help.className='development-tooltip';help.id=`development-help-${++helpId}`;help.setAttribute('role','tooltip');help.textContent=developmentHelp(card,pirate,coop,version);
 element.classList.add('has-development-help');element.setAttribute('aria-describedby',help.id);
 if(element.tagName!=='BUTTON')element.tabIndex=0;
 const place=()=>{if(!window.matchMedia('(min-width:1101px)').matches)return;document.querySelectorAll('.development-tooltip').forEach(node=>node.remove());document.body.append(help);const rect=element.getBoundingClientRect();const width=Math.min(260,window.innerWidth-16);help.style.width=`${width}px`;help.style.left=`${Math.max(8,Math.min(window.innerWidth-width-8,rect.right-width))}px`;help.style.maxHeight=`${Math.max(0,window.innerHeight-16)}px`;help.style.overflowY='auto';const height=help.getBoundingClientRect().height;const preferred=rect.top>=height+8?rect.top-height-8:rect.bottom+8;help.style.top=`${Math.max(8,Math.min(window.innerHeight-height-8,preferred))}px`;help.dataset.placement='below';};
 element.addEventListener('mouseenter',place);element.addEventListener('focus',place);element.addEventListener('mouseleave',()=>{if(!element.matches(':focus'))help.remove();});element.addEventListener('blur',()=>{if(!element.matches(':hover'))help.remove();});
}

const NS='http://www.w3.org/2000/svg';
export function icon(path:string, className='icon'):SVGSVGElement {
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class',className);svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const shape=document.createElementNS(NS,'path');shape.setAttribute('d',path);shape.setAttribute('fill','none');shape.setAttribute('stroke','currentColor');shape.setAttribute('stroke-width','2');shape.setAttribute('stroke-linecap','round');shape.setAttribute('stroke-linejoin','round');svg.append(shape);return svg;
}
export function resourceIcon(resource:Resource, paths:Readonly<Record<Resource,string>>=RESOURCE_PATHS):SVGSVGElement {const svg=icon(paths[resource],`icon resource-icon resource-${resource}`);svg.setAttribute('data-resource-icon',resource);return svg;}
export function desertIcon():SVGSVGElement {const svg=icon(DESERT_PATH,'icon desert-icon');svg.setAttribute('data-terrain-icon','desert');return svg;}
export function developmentIcon(card:Development):SVGSVGElement {const svg=icon(DEVELOPMENT_PATHS[card],`icon development-icon development-${card}`);svg.setAttribute('data-development-icon',card);return svg;}
export function developmentChip(card:Development,count:number,newCount=0,pirate=false,coop=false,version=1):HTMLElement {
  const chip=document.createElement('span');chip.className='development-chip';chip.setAttribute('role','img');
  const accessibleLabel=`${DEVELOPMENT_LABELS[card]}: ${count}${newCount?`, ${newCount} new this turn`:''}`;chip.setAttribute('aria-label',accessibleLabel);chip.title=accessibleLabel;
  const number=document.createElement('span');number.className='development-count';number.textContent=String(count);
  const label=document.createElement('span');label.className='development-card-label';label.textContent=DEVELOPMENT_LABELS[card];
  chip.append(illustratedDevelopmentIcon(card,developmentIcon(card)),number);
  if(newCount){const badge=document.createElement('span');badge.className='development-new';badge.textContent=newCount===count?'new':`${newCount} new`;chip.append(badge);}
  chip.append(label);attachDevelopmentHelp(chip,card,pirate,coop,version);
  return chip;
}
export function resourceChip(resource:Resource,count:number|'∞'):HTMLElement {
  const chip=document.createElement('span');chip.className=`resource-chip resource-chip-${resource}`;chip.setAttribute('data-resource',resource);chip.setAttribute('role','img');chip.setAttribute('aria-label',`${resource}: ${count==='∞'?'unlimited':count}`);
  const number=document.createElement('span');number.className='resource-count';number.textContent=String(count);const name=document.createElement('span');name.className='resource-name';name.textContent=RESOURCE_NAMES[resource];chip.append(illustratedIcon(resource,resourceIcon(resource)),number,name);return chip;
}
export function affordable(hand:Record<Resource,number>, cost:Partial<Record<Resource,number>>):boolean {return Object.entries(cost).every(([resource,amount])=>hand[resource as Resource] >= (amount ?? 0));}
