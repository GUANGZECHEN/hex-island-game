import type { Development } from '../rules/state.ts';

// Face artwork is presentation-only. The SVG fallback keeps owned cards and
// action buttons usable while local production assets load or if one fails.
const developmentArt = {
  gem: new URL('../../assets/tabletop/dev-gem.svg', import.meta.url).href,
  knight: new URL('../../assets/tabletop/dev-knight.webp', import.meta.url).href,
  monopoly: new URL('../../assets/tabletop/dev-monopoly.webp', import.meta.url).href,
  'road-building': new URL('../../assets/tabletop/dev-road-building.webp', import.meta.url).href,
  invention: new URL('../../assets/tabletop/dev-plenty.webp', import.meta.url).href,
  'equalize-rich': new URL('../../assets/tabletop/dev-equalize-rich.webp', import.meta.url).href,
  'equalize-poor': new URL('../../assets/tabletop/dev-equalize-poor.webp', import.meta.url).href,
  'swap-terrain': new URL('../../assets/tabletop/dev-swap-terrain.webp', import.meta.url).href,
  earthquake: new URL('../../assets/tabletop/dev-earthquake.webp', import.meta.url).href,
  upgrade: new URL('../../assets/tabletop/dev-upgrade.webp', import.meta.url).href,
  missile: new URL('../../assets/tabletop/dev-missile.webp', import.meta.url).href,
  hibernate: new URL('../../assets/tabletop/dev-hibernate.webp', import.meta.url).href,
  'controlled-roll': new URL('../../assets/tabletop/dev-controlled-roll.webp', import.meta.url).href,
  'victory-point': new URL('../../assets/tabletop/dev-victory.webp', import.meta.url).href,
} as const satisfies Record<Development, string>;

/**
 * Returns a development-card face with the original SVG as its loading/error
 * fallback. The wrapper is aria-hidden because its owning chip/button supplies
 * the live card label, count and action name in HTML.
 */
export function illustratedDevelopmentIcon(card: Development, fallback: SVGSVGElement): HTMLElement {
  const wrapper = document.createElement('span');
  wrapper.className = 'development-art';
  wrapper.setAttribute('aria-hidden', 'true');
  wrapper.setAttribute('data-art-source', `development:${card}`);
  wrapper.setAttribute('data-development-icon', card);
  const image = document.createElement('img');
  image.className = 'development-art-image';
  image.alt = '';
  image.decoding = 'async';
  image.onload = () => wrapper.classList.add('art-loaded');
  image.onerror = () => image.remove();
  wrapper.append(fallback, image);
  image.src = developmentArt[card];
  return wrapper;
}
