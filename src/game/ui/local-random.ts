/** Seed each local round independently of the public map seed. */
export function freshLocalRandomSeed(now=Date.now(), entropy=globalThis.crypto.getRandomValues(new Uint32Array(1))[0]):number {
  const low=now>>>0;
  const high=Math.floor(now/0x100000000)>>>0;
  return (entropy^low^high)>>>0;
}
