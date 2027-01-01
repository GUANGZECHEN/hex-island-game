import type { Resource } from '../rules/state';

// Literal URLs allow Vite to fingerprint the illustrations for relative deployments.
const art = {
  lumber: new URL('../../assets/tabletop/wood.webp', import.meta.url).href,
  brick: new URL('../../assets/tabletop/brick.webp', import.meta.url).href,
  wool: new URL('../../assets/tabletop/wool.webp', import.meta.url).href,
  grain: new URL('../../assets/tabletop/wheat.webp', import.meta.url).href,
  ore: new URL('../../assets/tabletop/ore.webp', import.meta.url).href,
  road: new URL('../../assets/tabletop/road.webp', import.meta.url).href,
  settlement: new URL('../../assets/tabletop/settlement.webp', import.meta.url).href,
  city: new URL('../../assets/tabletop/city.webp', import.meta.url).href,
  ship: new URL('../../assets/tabletop/ship.webp', import.meta.url).href,
  hand: new URL('../../assets/tabletop/cards.webp', import.meta.url).href,
  card: new URL('../../assets/tabletop/development.webp', import.meta.url).href,
  knight: new URL('../../assets/tabletop/knight.webp', import.meta.url).href,
  victory: new URL('../../assets/tabletop/victory.webp', import.meta.url).href,
} as const;
export type TabletopArt = keyof typeof art;
export const RESOURCE_NAMES: Record<Resource, string> = {lumber:'Wood', brick:'Brick', wool:'Wool', grain:'Wheat', ore:'Ore'};

/** Keep the SVG visible until the image has successfully loaded. */
export function illustratedIcon(kind:TabletopArt, fallback:SVGSVGElement):HTMLElement {
  const wrapper=document.createElement('span');wrapper.className='icon tabletop-icon';wrapper.setAttribute('aria-hidden','true');wrapper.setAttribute('data-art-source',`tabletop:${kind}`);
  if(kind==='lumber'||kind==='brick'||kind==='wool'||kind==='grain'||kind==='ore')wrapper.setAttribute('data-resource-icon',kind);
  const image=document.createElement('img');image.className='tabletop-icon-image';image.alt='';image.decoding='async';
  image.onload=()=>wrapper.classList.add('art-loaded');
  image.onerror=()=>image.remove();
  wrapper.append(fallback,image);image.src=art[kind];return wrapper;
}
