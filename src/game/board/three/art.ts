import * as THREE from 'three';
import { EMBLEM_INK, EMBLEM_ON_SAIL, HULL_STRIPE, PLAYER_SAIL_OUTLINE, SAIL_CLOTH, seatEmblem, type SeatEmblem } from '../../ui/player-emblem.ts';
import { PIRATE_CLOTH, PIRATE_COLORS, PIRATE_CROSS, PIRATE_PENNANT } from '../pirate-art.ts';
import { BOARD_RESOURCE_PATHS } from '../../ui/icons.ts';
import type { Resource } from '../../rules/state.ts';
import type { HexSetup, PortType } from '../setup.ts';
import { duneHeight, type GroundPoint, type PortBoatPlan } from './model.ts';

export const PORT_SAIL = { centerY: .61, size: .90 } as const;

/** Shared GPU resources have one owner and a bounded lifetime. */
export class ArtAssets {
  private geometries = new Map<string, THREE.BufferGeometry>();
  private materials = new Map<string, THREE.MeshStandardMaterial>();
  private labels = new Map<string, THREE.SpriteMaterial>();
  private textures = new Set<THREE.Texture>();
  private extras = new Set<THREE.Material>();
  geometry(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    let g = this.geometries.get(key); if (!g) { g = make(); this.geometries.set(key, g); } return g;
  }
  material(color: string | number): THREE.MeshStandardMaterial {
    const key = String(color); let m = this.materials.get(key);
    if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: .88, metalness: 0, flatShading: true }); this.materials.set(key, m); }
    return m;
  }
  extra<T extends THREE.Material>(m: T): T { this.extras.add(m); return m; }
  mesh(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  box(parent: THREE.Object3D, color: string | number, size: [number, number, number], x: number, y: number, z: number): THREE.Mesh {
    const g = this.geometry('cube', () => new THREE.BoxGeometry(1, 1, 1));
    const m = this.mesh(parent, g, this.material(color), x, y, z); m.scale.set(...size); return m;
  }
  label(text: string, kind: 'token' | 'sail' | 'robber', resource: Resource | null = null): THREE.SpriteMaterial {
    return this.canvasLabel(`${kind}:${text}:${resource}`, ctx => {
      if (kind === 'token' || kind === 'robber') {
        ctx.fillStyle = '#fff8dc'; ctx.strokeStyle = kind === 'robber' ? '#c3382f' : '#a49368'; ctx.lineWidth = kind === 'robber' ? 16 : 7;
        ctx.beginPath(); ctx.arc(128, 128, 109, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (kind === 'robber') { ctx.beginPath(); ctx.moveTo(53, 53); ctx.lineTo(203, 203); ctx.stroke(); }
        else {
          ctx.fillStyle = text === '6' || text === '8' ? '#b93b32' : text === '5' || text === '9' ? '#41799e' : '#314b3f';
          ctx.font = 'bold 102px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 128, 116);
          const count = 6 - Math.abs(7 - Number(text)); for (let i = 0; i < count; i++) { ctx.beginPath(); ctx.arc(128 + (i - (count - 1) / 2) * 20, 184, 6, 0, Math.PI * 2); ctx.fill(); }
        }
      } else {
        ctx.fillStyle = '#fff1cb'; ctx.strokeStyle = '#8d6a40'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(20, 23); ctx.lineTo(236, 37); ctx.quadraticCurveTo(213, 125, 236, 225); ctx.lineTo(20, 233); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Neutral running stitches use only the margin around the trade information.
        ctx.save();
        ctx.strokeStyle = '#8c7955'; ctx.lineWidth = 2.8; ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.moveTo(30, 34); ctx.lineTo(224, 47); ctx.quadraticCurveTo(207, 126, 224, 215); ctx.lineTo(30, 222); ctx.closePath();
        ctx.stroke(); ctx.restore();
        ctx.fillStyle = '#423b2f';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${resource ? 100 : 108}px system-ui, sans-serif`;
        ctx.fillText(text, 128, resource ? 75 : 128);
        if (resource) {
          const iconScale = 4.6;
          ctx.save();
          ctx.translate(128 - 12 * iconScale, 116);
          ctx.scale(iconScale, iconScale);
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = ({ lumber: '#25553c', brick: '#9c4735', wool: '#4d7845', grain: '#806017', ore: '#4b5b68' })[resource];
          ctx.stroke(new Path2D(BOARD_RESOURCE_PATHS[resource])); ctx.restore();
        }
      }
    });
  }
  pirateSail(): THREE.SpriteMaterial {
    return this.canvasLabel('pirate-blockade', ctx => {
      ctx.scale(2.56, 2.56);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = PIRATE_COLORS.trim; ctx.lineWidth = 2.2;
      for (const [shape, color] of [[PIRATE_CLOTH, PIRATE_COLORS.sail], [PIRATE_PENNANT, PIRATE_COLORS.pennant]]) {
        const outline = new Path2D(shape);
        ctx.fillStyle = color; ctx.fill(outline); ctx.stroke(outline);
      }
      ctx.lineWidth = 5; ctx.stroke(new Path2D(PIRATE_CROSS));
      ctx.fillStyle = PIRATE_COLORS.trim; ctx.textAlign = 'center';
      ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillText('CLOSED', 51, 75);
    });
  }
  playerSail(emblem: SeatEmblem): THREE.SpriteMaterial {
    return this.canvasLabel(`player-sail:${emblem.name}`, ctx => {
      ctx.scale(256 / 24, 256 / 24);
      const cloth = new Path2D(PLAYER_SAIL_OUTLINE);
      ctx.fillStyle = SAIL_CLOTH; ctx.fill(cloth);
      ctx.strokeStyle = '#66543c'; ctx.lineWidth = .9; ctx.lineJoin = 'round'; ctx.stroke(cloth);
      const { x, y, size } = EMBLEM_ON_SAIL;
      ctx.translate(x, y); ctx.scale(size / 24, size / 24);
      ctx.fillStyle = EMBLEM_INK; ctx.fill(new Path2D(emblem.path));
    }, true);
  }
  private canvasLabel(key: string, draw: (ctx: CanvasRenderingContext2D) => void, depthTest = false): THREE.SpriteMaterial {
    const cached = this.labels.get(key); if (cached) return cached;
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const ctx = c.getContext('2d'); if (!ctx) throw new Error('Canvas text rendering unavailable.');
    draw(ctx);
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; this.textures.add(texture);
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest, depthWrite: false, toneMapped: false });
    this.labels.set(key, mat); return mat;
  }
  sprite(parent: THREE.Object3D, material: THREE.SpriteMaterial, x: number, y: number, z: number, size: number): THREE.Sprite {
    const s = new THREE.Sprite(material); s.position.set(x, y, z); s.scale.set(size, size, 1); s.renderOrder = 10; parent.add(s); return s;
  }
  dispose(): void {
    this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); this.labels.forEach(m => m.dispose()); this.extras.forEach(m => m.dispose()); this.textures.forEach(t => t.dispose());
    this.geometries.clear(); this.materials.clear(); this.labels.clear(); this.textures.clear(); this.extras.clear();
  }
}
const TOP_COLORS = { forest: '#65865b', hills: '#cc8960', pasture: '#9fb774', fields: '#d7b65a', mountains: '#929b9d', desert: '#e1c98e' };
export function makeTerrain(assets: ArtAssets, hex: HexSetup, p: GroundPoint): { root: THREE.Group; token: THREE.Sprite | null } {
  const root = new THREE.Group(); root.position.set(p.x, 0, p.z); root.userData = { hexId: hex.hexId, terrain: hex.terrain }; root.name = `terrain:${hex.hexId}`;
  const base = assets.geometry('hex-base', () => new THREE.CylinderGeometry(.986, .986, .24, 6));
  assets.mesh(root, base, [assets.material('#85694d'), assets.material(TOP_COLORS[hex.terrain]), assets.material('#71513c')]);
  const offsets = [[-.43, -.29], [.38, -.30], [.05, .45]];
  if (hex.terrain === 'desert') {
    const dunes = assets.geometry('continuous-dunes', () => {
      const positions: number[] = [0, duneHeight(0, 0, 0), 0], colors: number[] = [], index: number[] = [];
      const sectors = 48, rings = 8;
      for (let r = 1; r <= rings; r++) for (let n = 0; n < sectors; n++) {
        const edge = Math.floor(n / 8), t = (n % 8) / 8, a = edge * Math.PI / 3, b = (edge + 1) * Math.PI / 3;
        const x = (Math.sin(a) * (1 - t) + Math.sin(b) * t) * .98 * r / rings;
        const z = (Math.cos(a) * (1 - t) + Math.cos(b) * t) * .98 * r / rings;
        positions.push(x, duneHeight(x, z, r / rings), z);
      }
      for (let n = 0; n < sectors; n++) index.push(0, 1 + n, 1 + (n + 1) % sectors);
      for (let r = 1; r < rings; r++) for (let n = 0; n < sectors; n++) {
        const a = 1 + (r - 1) * sectors + n, b = 1 + (r - 1) * sectors + (n + 1) % sectors, c = 1 + r * sectors + n, d = 1 + r * sectors + (n + 1) % sectors;
        index.push(a, c, d, a, d, b);
      }
      for (let i = 0; i < positions.length; i += 3) { const color = new THREE.Color('#ddc28a').lerp(new THREE.Color('#f1dda4'), Math.min(1, (positions[i + 1] - .12) * 4)); colors.push(color.r, color.g, color.b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
    });
    const mat = assets.extra(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }));
    assets.mesh(root, dunes, mat).userData.dunes = true;
    return { root, token: null };
  }
  offsets.forEach(([x, z], i) => {
    if (hex.terrain === 'forest') {
      // Pivot each tree at ground level so tapping a crown sways the whole tree.
      const tree = new THREE.Group(); tree.name = `tree:${i}`; tree.userData.decorative = 'tree';
      tree.position.set(x, 0, z); tree.rotation.y = i * .6; root.add(tree);
      assets.mesh(tree, assets.geometry('tree-trunk', () => new THREE.CylinderGeometry(.036, .05, .27, 6)), assets.material('#705135'), 0, .25, 0);
      assets.mesh(tree, assets.geometry('tree-crown', () => new THREE.ConeGeometry(.21, .59, 7)), assets.material(i % 2 ? '#3d7250' : '#2d6246'), 0, .55, 0);
    } else if (hex.terrain === 'mountains' || hex.terrain === 'hills') {
      const stone = new THREE.Group(); stone.name = `rock:${i}`; stone.userData.decorative = 'rock';
      stone.position.set(x, 0, z); stone.rotation.y = i * .7; root.add(stone);
      const rock = assets.mesh(stone, assets.geometry('rock', () => new THREE.DodecahedronGeometry(.24, 0)), assets.material(hex.terrain === 'mountains' ? (i % 2 ? '#74838b' : '#63717d') : (i % 2 ? '#bd6647' : '#ab5138')), 0, .26, 0);
      rock.scale.set(1, hex.terrain === 'mountains' ? 1.25 : .58, .9);
      if (hex.terrain === 'hills' && i === 2) for (let j = 0; j < 3; j++) assets.box(root, '#d68b61', [.13, .075, .13], x + (j - 1) * .16, .19, z + .12);
    } else if (hex.terrain === 'fields') {
      for (let j = 0; j < 3; j++) assets.box(root, j % 2 ? '#e2bd54' : '#efd471', [.06, .11, .34], x + (j - 1) * .10, .18, z);
    } else if (hex.terrain === 'pasture' && i < 2) {
      const sheep = assets.mesh(root, assets.geometry('sheep', () => new THREE.IcosahedronGeometry(.12, 1)), assets.material('#f4f0df'), x, .25, z); sheep.scale.set(1.4, .85, .85);
      assets.box(root, '#665341', [.07, .08, .07], x + .14, .23, z);
      assets.box(root, '#6b604d', [.15, .07, .08], x, .16, z);
    }
  });
  const token = assets.sprite(root, assets.label(String(hex.token), 'token'), 0, .48, 0, .54);
  return { root, token };
}
function boatHull(assets: ArtAssets): THREE.BufferGeometry {
  return assets.geometry('boat-hull', () => {
    const shape = new THREE.Shape(); shape.moveTo(-.53, -.22); shape.lineTo(.35, -.25); shape.quadraticCurveTo(.58, -.18, .67, 0); shape.quadraticCurveTo(.58, .18, .35, .25); shape.lineTo(-.53, .22); shape.quadraticCurveTo(-.68, 0, -.53, -.22);
    const g = new THREE.ExtrudeGeometry(shape, { depth: .18, bevelEnabled: true, bevelThickness: .024, bevelSize: .025, bevelSegments: 1, steps: 1, curveSegments: 6 }); g.rotateX(-Math.PI / 2); return g;
  });
}

export function makePirateBoat(assets: ArtAssets): THREE.Group {
  const pirate = new THREE.Group(); pirate.name = 'pirate-boat';
  assets.mesh(pirate, boatHull(assets), assets.material(PIRATE_COLORS.hull), 0, -.085, 0).name = 'pirate-hull';
  assets.box(pirate, '#795d48', [.86, .045, .36], -.04, .12, 0);
  assets.box(pirate, PIRATE_COLORS.hull, [.05, 1.04, .05], -.27, .64, 0);
  const sail = assets.sprite(pirate, assets.pirateSail(), 0, .67, 0, 1.15);
  sail.name = 'pirate-sail-and-pennant';
  return pirate;
}

export function makeBoatPort(assets: ArtAssets, type: PortType, plan: PortBoatPlan): THREE.Group {
  const root = new THREE.Group(); root.userData = { type, boat: true, decks: plan.decks };
  for (const deck of plan.decks) {
    const dx = deck.end.x - deck.start.x, dz = deck.end.z - deck.start.z, len = Math.hypot(dx, dz);
    const pier = new THREE.Group(); pier.name = `deck:${deck.vertexId}`; pier.userData.vertexId = deck.vertexId;
    pier.position.set((deck.start.x + deck.end.x) / 2, .11, (deck.start.z + deck.end.z) / 2); pier.rotation.y = -Math.atan2(dz, dx);
    assets.box(pier, '#a88658', [len, .065, .18], 0, 0, 0);
    for (const t of [-.32, .32]) assets.box(pier, '#775b3e', [.055, .27, .21], len * t, -.12, 0);
    const points: THREE.Vector3[] = []; for (let x = -len / 2 + .10; x < len / 2; x += .13) points.push(new THREE.Vector3(x, .035, -.08), new THREE.Vector3(x, .035, .08));
    const lines = assets.geometry(`pier-planks:${len.toFixed(6)}`, () => new THREE.BufferGeometry().setFromPoints(points));
    pier.add(new THREE.LineSegments(lines, assets.extra(new THREE.LineBasicMaterial({ color: '#6c5137', transparent: true, opacity: .6 })))); root.add(pier);
  }
  const boat = new THREE.Group(); boat.position.set(plan.center.x, 0, plan.center.z); boat.rotation.y = -Math.atan2(plan.tangent.z, plan.tangent.x); boat.name = 'port-boat';
  assets.mesh(boat, boatHull(assets), assets.material('#795139'), 0, -.10, 0);
  assets.box(boat, '#ceb37c', [.86, .028, .36], -.06, .10, 0);
  assets.box(boat, '#906642', [.88, .07, .045], -.04, .14, -.215); assets.box(boat, '#906642', [.88, .07, .045], -.04, .14, .215);
  for (const x of [-.35, .18]) assets.box(boat, '#b39667', [.06, .035, .34], x, .135, 0);
  assets.box(boat, '#715039', [.035, .84, .035], -.06, .56, .04);
  const resource = type === 'generic' ? null : type;
  const ratio = resource ? '2:1' : '3:1';
  const sail = assets.sprite(boat, assets.label(ratio, 'sail', resource), .03, PORT_SAIL.centerY, 0, PORT_SAIL.size);
  sail.name = 'boat-ratio';
  sail.userData = { ratio, resource, stitched: true };
  root.add(boat); return root;
}
/** Distinct tabletop silhouettes: a cottage settlement and a fortified, two-level city.
 * Geometry/materials are cached by ArtAssets; all details remain part of one board piece. */
export function makeBuilding(assets: ArtAssets, kind: 'settlement' | 'city' | 'ship', color: string, seat = 0): THREE.Group {
  const g = new THREE.Group(); g.userData.kind = kind;
  if(kind==='ship'){
    // Player-built harbor ship: compact colored hull and one ivory sail.
    // Stays at its owned vertex (separate from the ambient trade-port boats).
    const hull=assets.geometry('player-ship-hull',()=>{
      const shape=new THREE.Shape();shape.moveTo(-.34,-.13);
      shape.quadraticCurveTo(-.42,0,-.29,.13);shape.lineTo(.27,.13);
      shape.quadraticCurveTo(.43,0,.27,-.13);shape.closePath();
      const geo=new THREE.ExtrudeGeometry(shape,{depth:.14,bevelEnabled:true,bevelSize:.02,bevelThickness:.018,bevelSegments:1});
      geo.rotateX(-Math.PI/2);return geo;
    });
    assets.mesh(g,hull,assets.material(color),0,.32,0).name='player-ship-hull';
    // Carry the painted band over the deck bevel and both flanks so it reads from above, too.
    const stripe = assets.geometry('player-ship-stripe', () => {
      const positions: number[] = [], indices: number[] = [];
      const contour = [[-.153, .052], [-.153, .14], [-.13, .161], [.13, .161], [.153, .14], [.153, .052]];
      for (const [z, y] of contour) positions.push(-.26, y, z, -.13, y, z);
      for (let i = 0; i < contour.length - 1; i++) {
        const left = i * 2;
        indices.push(left, left + 2, left + 1, left + 1, left + 2, left + 3);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices); geometry.computeVertexNormals();
      return geometry;
    });
    assets.mesh(g, stripe, assets.material(HULL_STRIPE), 0, .32, 0).name = 'player-ship-stripe';
    assets.box(g, '#6c513a', [.032, .68, .035], -.16, .67, 0).name = 'player-ship-mast';
    const emblem = seatEmblem(seat);
    const sail = assets.sprite(g, assets.playerSail(emblem), .036, .49, .015, .67);
    // Hang the cloth above its deck anchor even when the camera looks straight down.
    sail.center.y = .055;
    sail.name = 'player-ship-sail';
    sail.userData.emblem = emblem.name;
    sail.renderOrder = 3;
    g.scale.setScalar(.68);
    return g;
  }
  if (kind === 'settlement') {
    assets.box(g, color, [.27, .25, .29], 0, .265, 0).name = 'settlement-walls';
    const roof = assets.geometry('house-roof', () => { const geo = new THREE.ConeGeometry(.245, .20, 4); geo.rotateY(Math.PI / 4); return geo; });
    assets.mesh(g, roof, assets.material(color), 0, .47, 0).name = 'settlement-roof';
    assets.box(g, '#f4ebd2', [.065, .09, .01], -.06, .285, .151);
    assets.box(g, '#574a3b', [.068, .14, .012], .065, .22, .153);
    return g;
  }

  // A small fortified town hall: readable colored walls, raised slate roof,
  // warm lit windows and a taller crenellated tower. Distinct even at phone size.
  const stone = '#d5d0bd', trim = '#ece3c9', slate = '#485f65', lit = '#ffe1a1';
  const accent = `#${new THREE.Color(color).multiplyScalar(.72).getHexString()}`;
  assets.box(g, '#8b8d80', [.65, .10, .52], 0, .17, 0).name = 'city-foundation';
  assets.box(g, accent, [.68, .06, .55], 0, .235, 0).name = 'city-footing-rim';
  assets.box(g, color, [.44, .39, .39], -.12, .455, 0).name = 'city-hall';
  assets.box(g, stone, [.475, .055, .425], -.12, .675, 0).name = 'city-cornice';
  const roof = assets.geometry('city-pavilion-roof', () => {
    const geo = new THREE.ConeGeometry(.32, .22, 4);
    geo.rotateY(Math.PI / 4);
    return geo;
  });
  assets.mesh(g, roof, assets.material(slate), -.12, .785, 0).name = 'city-hall-roof';
  assets.box(g, color, [.245, .54, .275], .205, .565, -.02).name = 'city-keep';
  assets.box(g, stone, [.29, .08, .31], .205, .87, -.02).name = 'city-keep-cap';
  for (const x of [.095, .315]) for (const z of [-.135, .095]) {
    assets.box(g, trim, [.085, .095, .075], x, .95, z).name = 'city-battlement';
  }
  assets.box(g, '#655145', [.125, .19, .029], -.12, .36, .214).name = 'city-door';
  assets.box(g, stone, [.17, .035, .04], -.12, .464, .215).name = 'city-door-lintel';
  // One compact horizontal hall window replaces the two tall vertical slits.
  assets.box(g,trim,[.17,.075,.018],-.12,.535,.208).name='city-window-frame';
  assets.box(g,lit,[.12,.043,.020],-.12,.535,.222).name='city-window';
  assets.box(g, '#b1ada0', [.26, .04, .13], -.12, .18, .31).name = 'city-stairs';
  g.scale.setScalar(.78);
  return g;
}
