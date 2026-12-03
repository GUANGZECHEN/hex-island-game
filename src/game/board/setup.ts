import { createIslandBoard, LEGACY_BOARD_VERSION, type BoardLayout, type Board, type Edge, type Hex } from './geometry.ts';

export type Terrain = 'forest' | 'hills' | 'pasture' | 'fields' | 'mountains' | 'desert';
export type Resource = 'lumber' | 'brick' | 'wool' | 'grain' | 'ore' | null;
export type NumberToken = 2 | 3 | 4 | 5 | 6 | 8 | 9 | 10 | 11 | 12;
export interface HexSetup { hexId: string; terrain: Terrain; resource: Resource; token: NumberToken | null }
export interface BoardSetup { seed: number; version: typeof GENERATOR_VERSION | typeof TWIN_CAPES_VERSION | typeof LAKEHEART_VERSION | typeof EXPANDED_EXPANDED_VERSION; layout: BoardLayout; robberHexId: string; piratePortEdgeId?: string; hexes: readonly HexSetup[]; ports: readonly Port[] }

export type PortType = Exclude<Resource, null> | 'generic';
export interface Port { edgeId: string; vertexIds: readonly [string, string]; type: PortType }
export const GENERATOR_VERSION = LEGACY_BOARD_VERSION;
export const TWIN_CAPES_VERSION = 'twin-capes-lakes-v1' as const;
export const LAKEHEART_VERSION = 'lakeheart-v1' as const;
export const EXPANDED_EXPANDED_VERSION = 'expanded-expanded-v1' as const;
export const MAX_TOKEN_SHUFFLES = 1000;
export const RESOURCE_BY_TERRAIN: Readonly<Record<Terrain, Resource>> = Object.freeze({forest:'lumber',hills:'brick',pasture:'wool',fields:'grain',mountains:'ore',desert:null});

const STANDARD_TERRAINS: readonly Terrain[] = ['forest','forest','forest','forest','hills','hills','hills','pasture','pasture','pasture','pasture','fields','fields','fields','fields','mountains','mountains','mountains','desert'];
const EXPANDED_TERRAINS: readonly Terrain[] = [...STANDARD_TERRAINS,'forest','hills','pasture','mountains','desert'];
const EXPANDED_EXPANDED_TERRAINS: readonly Terrain[] = [...EXPANDED_TERRAINS,'fields','fields','hills','mountains','desert'];
const STANDARD_TOKENS: readonly NumberToken[] = [2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12];
const EXPANDED_TOKENS: readonly NumberToken[] = [...STANDARD_TOKENS,4,5,6,9];
const EXPANDED_EXPANDED_TOKENS: readonly NumberToken[] = [...EXPANDED_TOKENS,3,8,10,11];
const EXPANDED_EXPANDED_PORTS: readonly PortType[] = ['generic','generic','generic','generic','lumber','lumber','brick','brick','wool','wool','grain','grain','ore','ore'];
const RANDOM_RANGE = 0x100000000;
const STANDARD_PORT_TYPES: readonly PortType[] = ['generic','generic','generic','generic','lumber','brick','wool','grain','ore'];
const EXPANDED_PORT_TYPES: readonly PortType[] = ['generic','generic','generic','generic','generic','generic','lumber','brick','wool','grain','ore'];

/** Each shoreline starts at its smallest edge and vertex, including enclosed lakes. */
function shorelines(board: Board): Edge[][] {
  const coast = board.edges.filter(edge => edge.hexIds.length === 1);
  const byVertex = new Map<string, Edge[]>();
  for (const edge of coast) for (const vertex of edge.vertexIds) {
    const incident = byVertex.get(vertex) ?? [];
    incident.push(edge); byVertex.set(vertex, incident);
  }
  const seen = new Set<string>(), loops: Edge[][] = [];
  for (const first of coast) {
    if (seen.has(first.id)) continue;
    const loop: Edge[] = [];
    let current = first, vertex = first.vertexIds[0];
    do {
      if (seen.has(current.id)) throw new Error('Invalid coastline cycle.');
      seen.add(current.id); loop.push(current);
      vertex = current.vertexIds[0] === vertex ? current.vertexIds[1] : current.vertexIds[0];
      const next = byVertex.get(vertex)?.find(edge => edge.id !== current.id);
      if (!next) throw new Error('Invalid coastline topology.');
      current = next;
    } while (current.id !== first.id);
    loops.push(loop);
  }
  return loops;
}

function spacedBerths(coast: readonly Edge[], count: number): Edge[] {
  return Array.from({ length: count }, (_, i) => coast[Math.round(i * coast.length / count)]);
}

let lakeheartPortIds:readonly string[]|undefined;
export function coastalPortSlots(layout: BoardLayout = 'standard', version?: string): Edge[] {
  const board = createIslandBoard(layout, version);
  if(layout==='lakeheart'&&lakeheartPortIds){const byId=new Map(board.edges.map(edge=>[edge.id,edge]));return lakeheartPortIds.map(id=>byId.get(id)!);}
  const [outer, ...lakes] = shorelines(board).sort((a,b) => b.length - a.length);
  if (layout === 'lakeheart') {
    // The 42-edge ocean, 30-edge outer lakebank and 18-edge center island.
    const lake=lakes[0],center=lakes[1];
    const vertices=new Map(board.vertices.map(v=>[v.id,{x:v.u*Math.sqrt(3)/2,y:v.v/2}]));
    const hexes=new Map(board.hexes.map(h=>[h.id,{x:Math.sqrt(3)*(h.q+h.r/2),y:1.5*h.r}]));
    const boat=(edge:Edge)=>{
      const a=vertices.get(edge.vertexIds[0])!,b=vertices.get(edge.vertexIds[1])!,h=hexes.get(edge.hexIds[0])!;
      const x=(a.x+b.x)/2,y=(a.y+b.y)/2,dx=x-h.x,dy=y-h.y,d=Math.hypot(dx,dy);
      return {x:x+1.03*dx/d,y:y+1.03*dy/d};
    };
    let selected:Edge[]=[],best=-Infinity;
    for(let i=0;i<lake.length;i++)for(let j=0;j<center.length;j++){
      const shifted=(edges:Edge[],offset:number)=>Array.from({length:4},(_,n)=>edges[(offset+Math.round(n*edges.length/4))%edges.length]);
      const choices=[...shifted(lake,i),...shifted(center,j)],positions=choices.map(boat);
      let min=Infinity;
      for(let a=0;a<positions.length;a++)for(let b=a+1;b<positions.length;b++)min=Math.min(min,Math.hypot(positions[a].x-positions[b].x,positions[a].y-positions[b].y));
      if(min>best+1e-9){best=min;selected=choices;}
    }
    const slots=[...spacedBerths(outer,8),...selected];lakeheartPortIds=slots.map(edge=>edge.id);return slots;
  }
  if (layout === 'expanded-expanded') return spacedBerths(outer,14);
  if (layout === 'twin-capes') {
    if (version === GENERATOR_VERSION) return spacedBerths(outer, 16);
    // Opposing diagonal banks give each boat its own water hex in a two-hex lake.
    const slots = [...spacedBerths(outer, 12), ...lakes.flatMap(lake => [lake[3], lake[8]])];
    const u = new Map(board.vertices.map(vertex => [vertex.id, vertex.u]));
    const midpoint = (e: Edge) => u.get(e.vertexIds[0])! + u.get(e.vertexIds[1])!;
    return slots.sort((a,b) => midpoint(a) - midpoint(b)); // eight ports on each cape
  }
  const indices=layout==='expanded-5-6'?[0,3,6,9,12,15,18,21,24,27,30]:[0,3,6,10,13,16,20,23,26];
  return indices.map(index => outer[index]);
}

/** Mulberry32 v1: produces a repeatable uint32 stream, not cryptographic randomness. */
function randomSource(seed: number): () => number {
  let state=seed;
  return () => { state=(state+0x6d2b79f5)>>>0; let x=state; x=Math.imul(x^(x>>>15),x|1); x^=x+Math.imul(x^(x>>>7),x|61); return (x^(x>>>14))>>>0; };
}
function randomIndex(n: number, random: () => number): number {
  const limit = RANDOM_RANGE - RANDOM_RANGE % n;
  for (let tries = 0; tries < 128; tries++) {
    const draw = random();
    if (draw < limit) return draw % n;
  }
  throw new Error('Unable to generate an unbiased shuffle index within 128 draws.');
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const draw = randomIndex(i + 1, random);
    [result[i],result[draw]] = [result[draw],result[i]];
  }
  return result;
}

const TWIN_TERRAINS: readonly Terrain[] = ['forest', 'hills', 'pasture', 'fields', 'mountains'];
const TWIN_PORTS_PER_CAPE: readonly PortType[] = ['generic', 'generic', 'generic', 'lumber', 'brick', 'wool', 'grain', 'ore'];
const CAPE_TOKENS: readonly NumberToken[] = [2,3,3,4,4,5,5,6,6,8,9,10,10,11];
const MIRRORED_CAPE_TOKENS = CAPE_TOKENS.map(token => (14 - token) as NumberToken);
// One resource gets two hexes, the others three. Each resource yields 8–10
// probability pips per cape; weak or strong rolls cannot all land on one resource.
const CAPE_PIP_GROUPS = [[5,3], [5,4,1], [5,3,2], [4,3,2], [4,3,2]] as const;
const isRed = (token: NumberToken) => token === 6 || token === 8;

function populateCape(cells: readonly Hex[], pool: readonly NumberToken[], scarce: Terrain, random: () => number): HexSetup[] {
  const redIds = new Set<string>();
  for (const hex of shuffle(cells, random)) {
    if (hex.neighborIds.some(id => redIds.has(id))) continue;
    redIds.add(hex.id);
    if (redIds.size === 3) break;
  }
  // On either cape every independent pair leaves room for a third red token.
  if (redIds.size !== 3) throw new Error('Twin Capes has no room for its three separated red tokens.');
  const high = shuffle(pool.filter(isRed), random);
  const regular = shuffle(pool.filter(token => !isRed(token)), random);
  const terrains = [scarce, ...shuffle(TWIN_TERRAINS.filter(terrain => terrain !== scarce), random)];
  const byPip: Terrain[][] = Array.from({ length: 6 }, () => []);
  CAPE_PIP_GROUPS.forEach((group, i) => {
    for (const pips of group) byPip[pips].push(terrains[i]);
  });
  const assignments = byPip.map(bucket => shuffle(bucket, random));
  return cells.map(hex => {
    const token = (redIds.has(hex.id) ? high : regular).pop()!;
    const terrain = assignments[6 - Math.abs(7 - token)].pop()!;
    return { hexId: hex.id, terrain, resource: RESOURCE_BY_TERRAIN[terrain], token };
  });
}

/** Reproduce the original two-cape saved board, including its random stream. */
function legacyTwinCapesSetup(seed: number, board: Board, random: () => number): BoardSetup {
  const [westScarce, eastScarce] = shuffle(TWIN_TERRAINS, random);
  const flip = randomIndex(2, random) === 1;
  const west = populateCape(board.hexes.filter(hex => hex.q < 0), flip ? MIRRORED_CAPE_TOKENS : CAPE_TOKENS, westScarce, random);
  const east = populateCape(board.hexes.filter(hex => hex.q > 0), flip ? CAPE_TOKENS : MIRRORED_CAPE_TOKENS, eastScarce, random);
  const neck = board.hexes.find(hex => hex.q === 0 && hex.r === 0)!;
  const neckToken = randomIndex(2, random) === 0 ? 4 : 10;
  const bridge: HexSetup = { hexId: neck.id, terrain: westScarce, resource: RESOURCE_BY_TERRAIN[westScarce], token: neckToken };
  // The canonical coast runs around one cape and then its opposite. Shuffle
  // the two halves separately to give both capes every trade specialty.
  const portTypes = [...shuffle(TWIN_PORTS_PER_CAPE, random), ...shuffle(TWIN_PORTS_PER_CAPE, random)];
  const ports = coastalPortSlots('twin-capes', GENERATOR_VERSION).map((edge, i) => ({ edgeId: edge.id, vertexIds: edge.vertexIds, type: portTypes[i] }));
  return { seed, version: GENERATOR_VERSION, layout: 'twin-capes', robberHexId: '',
    piratePortEdgeId: ports[randomIndex(ports.length, random)].edgeId, ports, hexes: [...west, bridge, ...east] };
}

const TWIN_TOKENS: readonly NumberToken[] = [...STANDARD_TOKENS, 5,9,4,10,3,11];
type ProductionTile = { terrain: Terrain; pips: number };

// Each eleven-tile shore has 35 pips. Exchanging the first two and next two
// terrain roles on the opposite shore spreads every resource across both capes.
const SHORE_PIPS = [[1,4,5], [2,4], [2,5], [2,4], [3,3]] as const;
function shoreAssignments(hexes: readonly Hex[], terrains: readonly Terrain[], random: () => number): Map<string, ProductionTile> {
  const tiles = SHORE_PIPS.flatMap((pips, i) => pips.map(p => ({ terrain: terrains[i], pips: p })));
  const pairs = hexes.flatMap((a,i) => hexes.slice(i+1).filter(b => !a.neighborIds.includes(b.id)).map(b => [a,b]));
  const hot = pairs[randomIndex(pairs.length, random)];
  const low = shuffle(tiles.filter(tile => tile.pips !== 5), random);
  const high = shuffle(tiles.filter(tile => tile.pips === 5), random);
  return new Map(hexes.map(hex => [hex.id, (hot.includes(hex) ? high : low).pop()!]));
}

function twinCapesSetup(seed: number, board: Board, random: () => number): BoardSetup {
  const terrains = shuffle(TWIN_TERRAINS, random);
  const [a,b,c,d,e] = terrains;
  const side = (hex: Hex) => 2 * hex.q + hex.r;
  const center = shuffle(board.hexes.filter(hex => side(hex) === 0), random);
  const tiles = new Map<string, ProductionTile>([
    [center[1].id, {terrain:c,pips:3}], [center[2].id, {terrain:d,pips:3}],
    ...shoreAssignments(board.hexes.filter(hex => side(hex) < 0), terrains, random),
    ...shoreAssignments(board.hexes.filter(hex => side(hex) > 0), [b,a,d,c,e], random),
  ]);
  const numbers: NumberToken[][] = Array.from({ length: 6 }, () => []);
  for (const token of shuffle(TWIN_TOKENS, random)) numbers[6 - Math.abs(7 - token)].push(token);
  const hexes = board.hexes.map((hex): HexSetup => {
    if (hex.id === center[0].id) return {hexId:hex.id,terrain:'desert',resource:null,token:null};
    const {terrain,pips} = tiles.get(hex.id)!;
    return { hexId: hex.id, terrain, resource: RESOURCE_BY_TERRAIN[terrain], token: numbers[pips].pop()! };
  });
  const portTypes = [...shuffle(TWIN_PORTS_PER_CAPE, random), ...shuffle(TWIN_PORTS_PER_CAPE, random)];
  const ports = coastalPortSlots('twin-capes').map((edge,i) => ({edgeId:edge.id, vertexIds:edge.vertexIds, type:portTypes[i]}));
  return { seed, layout:'twin-capes', version:TWIN_CAPES_VERSION, hexes, ports, robberHexId:center[0].id };
}

/** The central island has all five resources; the outer ring has all five
 * plus the only desert. Random shuffles never relax red-token adjacency. */
function lakeheartSetup(seed:number,board:Board,random:()=>number):BoardSetup {
  const distance=(hex:Hex)=>Math.max(Math.abs(hex.q),Math.abs(hex.r),Math.abs(hex.q+hex.r));
  const center=board.hexes.filter(h=>distance(h)<=1),outer=board.hexes.filter(h=>distance(h)===3);
  const innerTerrain=shuffle([...TWIN_TERRAINS,...shuffle(TWIN_TERRAINS,random).slice(0,2)],random);
  const outerTerrain=shuffle([...TWIN_TERRAINS,...TWIN_TERRAINS,...TWIN_TERRAINS,...shuffle(TWIN_TERRAINS,random).slice(0,2),'desert' as Terrain],random);
  const terrain=new Map([...center.map((h,i)=>[h.id,innerTerrain[i]] as const),...outer.map((h,i)=>[h.id,outerTerrain[i]] as const)]);
  const numbered=board.hexes.filter(h=>terrain.get(h.id)!=='desert'),desert=outer.find(h=>terrain.get(h.id)==='desert')!;
  for(let attempt=0;attempt<MAX_TOKEN_SHUFFLES;attempt++){
    const tokens=shuffle(TWIN_TOKENS,random),byId=new Map(numbered.map((h,i)=>[h.id,tokens[i]]));
    if(numbered.some(h=>isRed(byId.get(h.id)!)&&h.neighborIds.some(id=>isRed(byId.get(id)!))))continue;
    const types=[...shuffle(TWIN_PORTS_PER_CAPE,random),...shuffle(TWIN_PORTS_PER_CAPE,random)];
    const ports=coastalPortSlots('lakeheart').map((edge,i)=>({edgeId:edge.id,vertexIds:edge.vertexIds,type:types[i]}));
    return {seed,version:LAKEHEART_VERSION,layout:'lakeheart',robberHexId:desert.id,ports,
      hexes:board.hexes.map(h=>{const t=terrain.get(h.id)!;return {hexId:h.id,terrain:t,resource:RESOURCE_BY_TERRAIN[t],token:byId.get(h.id)??null};})};
  }
  throw new Error(`Unable to generate Lakeheart non-adjacent red tokens within ${MAX_TOKEN_SHUFFLES} shuffles.`);
}

/** Deterministically generates a setup in board hex order, or fails rather than relaxing adjacency. */
export function generateBoardSetup(seed: number,layout:BoardLayout='standard',version?:string): BoardSetup {
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Seed must be an unsigned 32-bit integer.');
  const random=randomSource(seed), board=createIslandBoard(layout,version);
  if (layout === 'lakeheart') {
    if(version!==undefined&&version!==LAKEHEART_VERSION)throw new Error('Invalid Lakeheart board version.');
    return lakeheartSetup(seed,board,random);
  }
  if (layout === 'expanded-expanded' && version!==undefined && version!==EXPANDED_EXPANDED_VERSION)throw new Error('Invalid Expanded Expanded board version.');
  if (layout === 'twin-capes') return version === GENERATOR_VERSION ? legacyTwinCapesSetup(seed, board, random) : twinCapesSetup(seed, board, random);
  const terrains=layout==='expanded-expanded'?EXPANDED_EXPANDED_TERRAINS:layout==='expanded-5-6'?EXPANDED_TERRAINS:STANDARD_TERRAINS;
  const tokenPool=layout==='expanded-expanded'?EXPANDED_EXPANDED_TOKENS:layout==='expanded-5-6'?EXPANDED_TOKENS:STANDARD_TOKENS;
  const portPool=layout==='expanded-expanded'?EXPANDED_EXPANDED_PORTS:layout==='expanded-5-6'?EXPANDED_PORT_TYPES:STANDARD_PORT_TYPES;
  const terrain=shuffle(terrains,random);
  const numbered=board.hexes.filter((_,index)=>terrain[index]!=='desert');
  const deserts=board.hexes.filter((_,index)=>terrain[index]==='desert');
  for(let attempt=0;attempt<MAX_TOKEN_SHUFFLES;attempt++){
    const tokens=shuffle(tokenPool,random), tokenById=new Map(numbered.map((hex,index)=>[hex.id,tokens[index]]));
    const red=(token: NumberToken | undefined): boolean => token===6||token===8;
    if(numbered.some(hex=>red(tokenById.get(hex.id))&&hex.neighborIds.some(id=>red(tokenById.get(id)))))continue;
    const portTypes = shuffle(portPool, random);
    const ports = coastalPortSlots(layout).map((edge, index) => ({edgeId:edge.id, vertexIds:edge.vertexIds, type:portTypes[index]}));
    return {seed,version:layout==='expanded-expanded'?EXPANDED_EXPANDED_VERSION:GENERATOR_VERSION,layout,robberHexId:deserts[0].id,ports,hexes:board.hexes.map((hex,index)=>({hexId:hex.id,terrain:terrain[index],resource:RESOURCE_BY_TERRAIN[terrain[index]],token:tokenById.get(hex.id)??null}))};
  }
  throw new Error(`Unable to generate non-adjacent red tokens within ${MAX_TOKEN_SHUFFLES} shuffles.`);
}
