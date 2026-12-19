import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { ACTION_PATHS, BOARD_BUILDING_PATHS, BOARD_RESOURCE_PATHS, DESERT_PATH, DEVELOPMENT_PATHS, RESOURCE_PATHS, affordable, desertIcon, developmentChip, developmentHelp, resourceChip } from '../src/game/ui/icons.ts';

test('the five resources and common actions have distinct local SVG paths',()=>{
 assert.deepEqual(Object.keys(RESOURCE_PATHS).sort(),['brick','grain','lumber','ore','wool']);
 assert.equal(new Set(Object.values(RESOURCE_PATHS)).size,5);assert.ok(DESERT_PATH.length>10);
 for(const name of ['dice','road','settlement','city','card','hand','trade','victory','end'] as const)assert.ok(ACTION_PATHS[name]);
 assert.deepEqual(Object.keys(DEVELOPMENT_PATHS).sort(),['controlled-roll','earthquake','equalize-poor','equalize-rich','hibernate','invention','knight','missile','monopoly','road-building','swap-terrain','upgrade','victory-point']);assert.equal(new Set(Object.values(DEVELOPMENT_PATHS)).size,13);
});
test('desert uses a local SVG icon',()=>{
 class Element { attributes=new Map<string,string>();children:Element[]=[];className='';setAttribute(k:string,v:string){this.attributes.set(k,v);}append(...items:Element[]){this.children.push(...items);} }
 const previous=globalThis.document;Object.assign(globalThis,{document:{createElementNS:()=>new Element()}});
 try{const svg=desertIcon() as unknown as Element;assert.equal(svg.attributes.get('data-terrain-icon'),'desert');}
 finally{Object.assign(globalThis,{document:previous});}
});
test('resource chips provide an accessible resource and count',()=>{
 class Element { attributes=new Map<string,string>();children:Element[]=[];textContent='';className='';classList={add:(_value:string)=>{}};tag:string;constructor(tag:string){this.tag=tag;}setAttribute(key:string,value:string){this.attributes.set(key,value);}append(...items:Element[]){this.children.push(...items);}addEventListener(_type:string,_handler:()=>void){} }
 const previous=globalThis.document;Object.assign(globalThis,{document:{createElement:(tag:string)=>new Element(tag),createElementNS:(_ns:string,tag:string)=>new Element(tag)}});
 try {const chip=resourceChip('lumber',3) as unknown as Element;assert.equal(chip.attributes.get('role'),'img');assert.equal(chip.attributes.get('aria-label'),'lumber: 3');assert.equal(chip.children[0].attributes.get('data-resource-icon'),'lumber');assert.equal(chip.children[1].textContent,'3');const unlimited=resourceChip('ore','∞') as unknown as Element;assert.equal(unlimited.attributes.get('aria-label'),'ore: unlimited');assert.equal(unlimited.children[1].textContent,'∞');}
 finally {Object.assign(globalThis,{document:previous});}
});
test('affordability checks all required resource quantities',()=>{
 const hand={lumber:1,brick:1,wool:0,grain:2,ore:3};
 assert.equal(affordable(hand,{lumber:1,brick:1}),true);assert.equal(affordable(hand,{wool:1}),false);assert.equal(affordable(hand,{grain:2,ore:3}),true);assert.equal(affordable(hand,{grain:3}),false);
});

test('development chips expose card type, count and new-card state',()=>{
 class Element { attributes=new Map<string,string>();children:Element[]=[];textContent='';className='';classList={add:(_value:string)=>{}};tag:string;constructor(tag:string){this.tag=tag;}setAttribute(key:string,value:string){this.attributes.set(key,value);}append(...items:Element[]){this.children.push(...items);}addEventListener(_type:string,_handler:()=>void){} }
 const previous=globalThis.document;Object.assign(globalThis,{document:{createElement:(tag:string)=>new Element(tag),createElementNS:(_ns:string,tag:string)=>new Element(tag)}});
 try{const chip=developmentChip('knight',2,1) as unknown as Element;assert.equal(chip.attributes.get('role'),'img');assert.match(chip.attributes.get('aria-label')??'',/Knight: 2/);assert.equal(chip.children[0].attributes.get('data-development-icon'),'knight');assert.equal(chip.children[1].textContent,'2');assert.equal(chip.children[2].textContent,'1 new');}
 finally{Object.assign(globalThis,{document:previous});}
});


test('resource controls use the original golden wheat sheaf and the same upright stalk as the map',()=>{
 const wheat=readFileSync(new URL('../src/assets/tabletop/wheat.webp',import.meta.url));
 assert.equal(createHash('sha256').update(wheat).digest('hex'),'9abfad79356a267b891f02fee43717ad308f64bdfd08f7364f58da12634ad236');
 assert.equal(RESOURCE_PATHS.grain,'M12 21V3m0 14-4-3m4 0 4-3m-4 0L8 8m4 0 4-3');
 assert.equal(BOARD_RESOURCE_PATHS.grain,RESOURCE_PATHS.grain);
});

test('W1 wool and B3 buildings retain local SVG path data',()=>{
 assert.match(RESOURCE_PATHS.wool,/M7 18\.5c-2\.5 0-4\.5-1\.9/);
 assert.equal(BOARD_RESOURCE_PATHS.wool,RESOURCE_PATHS.wool);
 assert.deepEqual(Object.keys(BOARD_BUILDING_PATHS).sort(),['city','settlement']);
 for(const kind of ['settlement','city'] as const){
  assert.ok(BOARD_BUILDING_PATHS[kind].shell.length>10);
  assert.ok(BOARD_BUILDING_PATHS[kind].accent.length>5);
  assert.ok(BOARD_BUILDING_PATHS[kind].detail.length>5);
 }
 assert.notEqual(BOARD_BUILDING_PATHS.settlement.shell,BOARD_BUILDING_PATHS.city.shell);
});


test('development help describes timing and variant-specific card effects',()=>{
 for(const card of ['knight','road-building','invention','monopoly'] as const){const help=developmentHelp(card);assert.match(help,/自己的掷骰或行动阶段/);assert.doesNotMatch(help,/本回合买到的牌不能使用|每回合最多使用一张非胜利点发展卡/);}
 assert.match(developmentHelp('knight',true),/该港口的贸易比率关闭/);
 assert.doesNotMatch(developmentHelp('knight',true),/窃取/);
 assert.doesNotMatch(developmentHelp('knight',false,true),/窃取/);
 assert.match(developmentHelp('victory-point'),/宣告胜利时计入/);
 assert.doesNotMatch(developmentHelp('victory-point'),/自己的掷骰或行动阶段/);
 assert.match(developmentHelp('monopoly',false,true),/从银行拿取两张/);
 assert.match(developmentHelp('hibernate'),/正常掷骰并结算产出/);
 assert.match(developmentHelp('controlled-roll'),/自己的掷骰前/);assert.doesNotMatch(developmentHelp('controlled-roll'),/本回合买到的牌|另一张发展卡/);
});
