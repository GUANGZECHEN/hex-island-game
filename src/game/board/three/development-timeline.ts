import type { DevelopmentPlayEffect } from '../../rules/state.ts';

/** Pure presentation timing. These values never affect the authoritative game. */
export type DevelopmentPhase = 'flash-one' | 'flash-gap' | 'flash-two' | 'flight' | 'crack' | 'transform' | 'fall' | 'explosion' | 'smoke' | 'reveal';
export interface DevelopmentFrame { phase: DevelopmentPhase; progress: number; }

const FLASH: ReadonlyArray<readonly [DevelopmentPhase, number]> = [
  ['flash-one', 240], ['flash-gap', 180], ['flash-two', 240],
];

/** Returns null after the last phase, allowing a renderer to reveal committed state. */
export function developmentFrame(card: DevelopmentPlayEffect['card'], elapsed: number, reduced = false): DevelopmentFrame | null {
  let phases: ReadonlyArray<readonly [DevelopmentPhase, number]>;
  switch (card) {
    case 'swap-terrain': phases = [...FLASH, ['flight', 1100], ['reveal', 1]]; break;
    case 'earthquake': phases = [...FLASH, ['crack', 1500], ['reveal', 1]]; break;
    case 'upgrade': phases = [...FLASH, ['transform', 600], ['reveal', 1]]; break;
    case 'missile': phases = [['fall', 700], ['explosion', 350], ['smoke', 1100], ['reveal', 1]]; break;
    default: return null;
  }
  // Reduced motion keeps a short static target indication, with no flight or shaking.
  if (reduced) phases = [['flash-one', 180], ['reveal', 1]];
  let remaining = Math.max(0, elapsed);
  for (const [phase, duration] of phases) {
    if (remaining < duration) return { phase, progress: remaining / duration };
    remaining -= duration;
  }
  return null;
}

/** Whether committed replacement visuals must cover the pre-effect scene. */
export function svgDevelopmentReplaces(card:DevelopmentPlayEffect['card'], phase:DevelopmentPhase):boolean {
  return card==='missile' ? phase==='explosion'||phase==='smoke'||phase==='reveal' :
    card==='upgrade' ? phase==='transform'||phase==='reveal' :
    card==='earthquake' ? phase==='crack'||phase==='reveal' :
    card==='swap-terrain' ? phase==='flight'||phase==='reveal' : false;
}

/** Starts at the first paint opportunity, after any synchronous layout work. */
export function createDevelopmentClock(): (frameTime:number)=>number {
 let previous:number|undefined, elapsed=0;
 return frameTime=>{if(previous===undefined){previous=frameTime;return 0;}const delta=Math.max(0,frameTime-previous);previous=Math.max(previous,frameTime);elapsed+=Math.min(delta,64);return elapsed;};
}
