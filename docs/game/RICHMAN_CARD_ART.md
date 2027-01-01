# Richman development-card artwork

Date: 2026-12-11 (Asia/Shanghai)

## Version 2 additions (2026-12-19)

Richman v2 removes Hibernate from new games and adds Upgrade and Missile. Hibernate's existing artwork remains only for archived v1 games. The active v2 reference contains twelve types overall: the five original types, five retained Richman additions and these two new types. See [RICHMAN_CARDS.md](RICHMAN_CARDS.md) for the 25-card composition.

Both new original illustrations were created using separate built-in imagegen calls. Existing Road Building and Earthquake artwork were inspected and supplied as style references. The generated 1254 × 1254 opaque PNGs were resized and encoded as 640 × 640 RGB WebP at quality 88, without repainting, compositing or adding labels.

| Runtime asset | Source PNG | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| dev-upgrade.webp | exec-22d21037-4a6f-4587-b865-aac6b31a332a.png | 164350 | `b22917ecf67ea116c3c379bf65051d078a55b9327e8430c10aeeb1320fa2c029` |
| dev-missile.webp | exec-a062705e-d9c3-410d-9e5f-9efa07dc2ed6.png | 120010 | `214fcbf9169a9aa60da17d5555be6e0f72535250c10aad0deefe99c26368f41e` |

### Upgrade final prompt

Reference: `src/assets/tabletop/dev-road-building.webp`.

```text
Use case: stylized-concept. Asset type: square full-bleed premium tabletop game development-card illustration. Reference is the existing Road Building card, provided only for visual style: warm hand-painted tactile miniature coastal village, stone and terracotta, polished storybook realism. New theme UPGRADE: a charming small terracotta-roof stone cottage at lower left transforms upward into a larger beautiful fortified town hall at the center-right, with a taller stone tower and a broad blue-tiled roof. A clearly visible elegant ascending arc of golden construction magic connects the small cottage to the completed large building; a few floating stone blocks rise into place along the arc. The larger town hall dominates and is recognizable at a tiny thumbnail. Calm turquoise coastal bay and softened village in the background, warm sunlight, magical improvement and growth, no destruction. Square1024x1024, opaque background, composition fully filled. NO text, letters, numbers, cost symbols, labels, UI, card border, logos, watermarks, or people.
```

### Missile final prompt

Reference: `src/assets/tabletop/dev-earthquake.webp`.

```text
Use case: stylized-concept. Asset type: square full-bleed premium tabletop game development-card illustration. Reference is an existing Earthquake card, provided only for the hand-painted tactile miniature coastal board-game style, not the cracked terrain composition. New theme MISSILE: a single bold whimsical silver-and-brass game rocket with a small red nose is dropping vertically nose-down from directly above onto the tall tower of a larger toy-like stone city building on a small coastal island. A bright compact amber-orange impact burst at the tower roof and rolling pearly smoke, a few tiny harmless roof-block fragments; through the clearing lower smoke a modest small stone cottage with terracotta roof is visible, conveying a city reduced to a village house. Dominant readable descending rocket and clear building silhouette, dramatic soft plum-blue sky against the warm explosion, turquoise sea and distant coast, polished warm painterly 3D storybook realism, elegant handmade tabletop miniature materials. Make it playful fantasy property damage, no real military markings or realistic technical weapon details, no people, injuries or gore. Square1024x1024 opaque full-bleed, no text, letters, numbers, UI, card frame, labels, logos or watermark.
```

The two originals were visually inspected for a readable card-scale subject and consistency with the existing coastal tabletop style. Production files were checked for dimensions, encoding and checksums. Live labels, original deck totals and Chinese hover descriptions remain separate from the illustration.

## Original version 1 artwork records


## Scope and production

Six original illustrations supply the six new development-card types in the Product Owner-approved optional Richman deck. Existing Monopoly, Road Building, Invention, Victory Point and Knight illustrations remain in use. Rules are specified in [RICHMAN_CARDS.md](RICHMAN_CARDS.md).

Each illustration was created with a separate built-in imagegen call, using the full prompt recorded below. The existing Monopoly card was visually inspected to match the warm miniature coastal board-game style. No external image source or fallback generation CLI was used.

The generated opaque PNG originals remain in the generation output directory. Delivery processing only resizes to 640 × 640 and encodes WebP at quality 88; it does not crop, paint or composite. All card names, counts and help text remain live UI. No illustration contains baked-in labels or card rules.

## Runtime assets

| File under src/assets/tabletop | Original dimensions | Delivery dimensions | Bytes | SHA-256 |
| --- | --- | --- | ---: | --- |
| dev-equalize-rich.webp | 1254 × 1254 | 640 × 640 | 162396 | `b9658bcf21fb6fdb9efd333ae9d3dee4f75f1328e03154195b3c40e2e979bfb5` |
| dev-equalize-poor.webp | 1254 × 1254 | 640 × 640 | 121682 | `a841ee084326d78443e565462b79400bcea89a36cbafdc700eb2d17021fc4475` |
| dev-swap-terrain.webp | 1254 × 1254 | 640 × 640 | 133886 | `b77850df38957d16192cfa5e5178449f2191823b7569437d8d7ad52189c1c7e3` |
| dev-earthquake.webp | 1254 × 1254 | 640 × 640 | 146106 | `bdc36ee9b45fb9f148698d04a63ba41377fcee9c9032fbd9370edae682655f4a` |
| dev-hibernate.webp | 1254 × 1254 | 640 × 640 | 119986 | `5c15689d21819bfcb6bf10dcc1dd944dfebb0ef82e6a773679f6df9210886571` |
| dev-controlled-roll.webp | 1254 × 1254 | 640 × 640 | 96850 | `3e4383dd38d1e19d8972c74775c9e256aa6ae013e594285938801bb80593a7bf` |

Total delivery size: 780906 bytes.

## Final generation prompts

### equalize-rich

Original output filename: `exec-8af006ee-2598-40ab-9139-b6be14fcb88f.png`.

```text
Use case: stylized-concept. Asset type: square, full-bleed illustration for a premium illustrated seaside strategy board-game development card, no card frame. Style: warm polished painterly 3D storybook realism, tactile wood, brass, stone and cloth, gentle depth of field, miniature coastal village atmosphere, elegant handcrafted tabletop game art. Composition: one bold easily recognizable central subject fills the middle 75 percent, clean readable silhouette at a tiny card thumbnail, background secondary and softly detailed. No words, no letters, no labels, no watermark, no UI, no border. Theme: Equalize Rich, shared abundance. A splendid open wooden treasury chest pouring a warm magical golden stream into three rustic supply baskets, all baskets now equally overflowing with wheat, wool, timber and small stones. Inviting cream and amber light, a peaceful blue-roof coastal village in the distance. Clearly cheerful increase and abundance, generous upward glowing arcs.
```

### equalize-poor

Original output filename: `exec-2406e0b2-4fef-40d9-bf60-c02a38551d0e.png`.

```text
Use case: stylized-concept. Asset type: square, full-bleed illustration for a premium illustrated seaside strategy board-game development card, no card frame. Style: warm polished painterly 3D storybook realism, tactile wood, brass, stone and cloth, gentle depth of field, miniature coastal village atmosphere, elegant handcrafted tabletop game art. Composition: one bold easily recognizable central subject fills the middle 75 percent, clean readable silhouette at a tiny card thumbnail, background secondary and softly detailed. No words, no letters, no labels, no watermark, no UI, no border. Theme: Equalize Poor, reducing unequal excess. Three rustic wooden resource trays each holding the same small modest bundle of wheat, timber and ore, with a larger collection chest behind receiving the surplus supplies in a gentle swirling stream. Cool muted plum and slate-blue shadows, warm brass accents, an evening seaside market. A dignified playful redistribution scene with no people and no text, clearly distinct from a golden abundance chest.
```

### swap-terrain

Original output filename: `exec-b08ee3b9-c0f3-47f5-b08c-7da9a418302a.png`.

```text
Use case: stylized-concept. Asset type: square, full-bleed illustration for a premium illustrated seaside strategy board-game development card, no card frame. Style: warm polished painterly 3D storybook realism, tactile wood, brass, stone and cloth, gentle depth of field, miniature coastal village atmosphere, elegant handcrafted tabletop game art. Composition: one bold easily recognizable central subject fills the middle 75 percent, clean readable silhouette at a tiny card thumbnail, background secondary and softly detailed. No words, no letters, no labels, no watermark, no UI, no border. Theme: permanent terrain exchange. Two chunky floating hexagonal island tiles very close to each other, one lush forest with tall stylized trees and one warm golden wheat field. Two elegant luminous curved trails wrap between them to suggest the tiles exchanging their resource character. Dramatic readable paired hexagons, turquoise sea backdrop, warm sun, rich tactile miniature landscape. No numeric tokens or printed arrows.
```

### earthquake

Original output filename: `exec-67bd2cf8-76ac-4a7d-a330-352e7e78996c.png`.

```text
Use case: stylized-concept. Asset type: square, full-bleed illustration for a premium illustrated seaside strategy board-game development card, no card frame. Style: warm polished painterly 3D storybook realism, tactile wood, brass, stone and cloth, gentle depth of field, miniature coastal village atmosphere, elegant handcrafted tabletop game art. Composition: one bold easily recognizable central subject fills the middle 75 percent, clean readable silhouette at a tiny card thumbnail, background secondary and softly detailed. No words, no letters, no labels, no watermark, no UI, no border. Theme: earthquake destroys roads. A single elevated hexagonal grassy island tile with a dramatic jagged glowing fissure through it, breaking a winding little timber-and-brick road into separated sections. Tiny road timbers and reddish bricks tumbling near the crack, dust puffs, two small distant cottages safely intact. Large central cracked terrain silhouette, warm earth and amber colors against turquoise coastal background, playful fantasy disaster, no people, no injuries.
```

### hibernate

Original output filename: `exec-12b8576a-fb2d-4a3c-9fe6-70b7fb73c1d9.png`.

```text
Use case: stylized-concept. Asset type: square, full-bleed illustration for a premium illustrated seaside strategy board-game development card, no card frame. Style: warm polished painterly 3D storybook realism, tactile wood, brass, stone and cloth, gentle depth of field, miniature coastal village atmosphere, elegant handcrafted tabletop game art. Composition: one bold easily recognizable central subject fills the middle 75 percent, clean readable silhouette at a tiny card thumbnail, background secondary and softly detailed. No words, no letters, no labels, no watermark, no UI, no border. Theme: hibernation skips a turn. A friendly round medieval adventurer's helmet and cloak resting beside a large sleeping brown bear curled comfortably on a blue wool blanket, with a crescent moon and softly glowing winter-blue motes above. Cozy sleepy fairytale mood, a quiet coastal cottage background, dominant blue and lavender with warm golden lamplight. Simple large central bear silhouette, clearly asleep with closed eyes, no text or Z letters.
```

### controlled-roll

Original output filename: `exec-16c5d4fb-fcc9-4e08-ac13-65cb0b18dcbe.png`.

```text
Use case: stylized-concept. Asset type: square, full-bleed illustration for a premium illustrated seaside strategy board-game development card, no card frame. Style: warm polished painterly 3D storybook realism, tactile wood, brass, stone and cloth, gentle depth of field, miniature coastal village atmosphere, elegant handcrafted tabletop game art. Composition: one bold easily recognizable central subject fills the middle 75 percent, clean readable silhouette at a tiny card thumbnail, background secondary and softly detailed. No words, no letters, no labels, no watermark, no UI, no border. Theme: controlled dice. A large beautiful ivory six-sided die with inset colored pips, floating above a small antique brass handheld control device with a ruby-red round button and a short brass lever. A soft golden ring of magic links the device to the die, velvet deep blue cloth on a wooden table, softly blurred seaside workshop behind. Die has realistic visible 3D faces with standard round pips, red pips for the one/four faces and blue pips for others. No text or written digits, bold readable central die and control button.
```

## Asset verification

All six originals were visually inspected for the correct subject, a readable central silhouette, coherent warm coastal tabletop style, and absence of baked-in labels. Delivery files were reopened to confirm dimensions and encoding; actual sizes and SHA-256 hashes are recorded above. Browser loading and desktop/mobile integration are covered by the Richman browser acceptance gate.
