# Development card artwork

Date: 2026-12-11 (Asia/Shanghai)

## Request and scope

The Product Owner requested distinct card artwork for the development cards shown in the existing right-side game controls. This asset task supplies the five existing card types. It does not change card rules, counts, play availability, privacy projection, player identity, or network behavior.

## Production

Created with the built-in `image_gen.imagegen` tool, using five separate generation calls. No fallback CLI or external image source was used. Existing project knight and cottage artwork was visually inspected to match the warm miniature tabletop direction; these are new images generated from the prompts below.

The tool returned five 1254 × 1254 opaque PNG originals. Each selected illustration was copied into the project as a 640 × 640 WebP at quality 88. Delivery processing only resized and encoded the original image; it did not crop, paint, composite, or alter the illustration. The original PNGs remain in the generation output directory.

All images are square, full-bleed scenes with no baked-in text. Card names, quantities, new-card status, and action state must be rendered as live HTML by the UI. The art does not disclose cards in another player's hand.

## Assets

| File under `src/assets/tabletop/` | Dimensions | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| `dev-knight.webp` | 640 × 640 | 110188 | `926ddc2986e90a0e343b6c31be66569d7902f549ba67605b9383c9f6c99b7f4e` |
| `dev-road-building.webp` | 640 × 640 | 134026 | `2350f9a7493bd4aebd3d9f347fd7c58b644e1ed6d6b1899def059f60ca968724` |
| `dev-plenty.webp` | 640 × 640 | 144328 | `ab68df5951fb562fb3199d8ee12d6c7f2ed374682f180b2873042eee3285338a` |
| `dev-monopoly.webp` | 640 × 640 | 107794 | `5a39f70ad5a022b2a416b4927fedbc63d5e933d968f7bcac644f66cc55ef7621` |
| `dev-victory.webp` | 640 × 640 | 111786 | `0a35170b7948c7c8009aeac07969707913e77a00accf447229878299242453b5` |

Total delivery size: 608122 bytes.

| Game type | Asset | Visual identity |
| --- | --- | --- |
| `knight` | `dev-knight.webp` | Blue-cloaked guard, silver helmet and shield |
| `road-building` | `dev-road-building.webp` | Warm stone road and bridge between cottages |
| `invention` (Invention) | `dev-plenty.webp` | Golden wheat and creamy wool in a harvest basket |
| `monopoly` | `dev-monopoly.webp` | Brass balance, treasure chest and resource crates on purple cloth |
| `victory-point` | `dev-victory.webp` | Gold laurel and star before an island town hall |

## Shared generation prompt

```text
Use case: stylized-concept.
Asset type: a finished square illustration for a small development-card face in an original island settlement strategy board game. Create one single illustration, not a UI mockup, not a sheet, not several cards.
Style: premium cozy tabletop storybook illustration, painterly but crisply modeled miniature objects, warmly lit ivory plaster, tactile carved timber, stone, cloth and burnished metals, tasteful detail, a warm parchment and muted forest-teal world. The existing game has warmly lit ivory cottages with blue roofs and a silver medieval helmet with gold trim and a blue plume.
Composition: square 1:1 canvas, full bleed softly painted scene, one large readable central subject, clean silhouette and simple lower-detail background; must remain recognizable at 80 pixels wide. Keep all identifying subject features within the central 80 percent. No border or card frame; the application will add one.
Constraints: original artwork, no text, no words, no letters, no numerals, no labels, no logos or watermark, no UI, no card stats, no photorealistic humans, no tiny decorative clutter.
```

## Subject prompts

The shared prompt was followed by exactly one of the following subjects in each generation call.

### knight

```text
Primary request: KNIGHT card. A friendly but stalwart medieval island guard in silver armor and a rich blue cloak, shown as a three-quarter bust with a prominent blue-plumed closed helmet and a sturdy shield. Gold trim catches warm light. A simple coastal stone tower and soft teal sea sit behind him. The helmet and shield are the clear dominant shapes. Confident protective mood, blue and silver color identity; no weapon pointed at the viewer.
```

Original output filename: `exec-8e55ce72-38f8-4c78-842d-04ec2195b51f.png`.

### road-building

```text
Primary request: ROAD BUILDING card. A sturdy newly built stone-and-timber bridge with a broad winding road leading between two small warm ivory coastal cottages with terracotta roofs. Emphasize the beautifully constructed road and bridge as the large central subject, with sunlit ochre paving, wooden beams and simple grassy island edges. Amber, terracotta and ochre color identity. Clear route silhouette, no people, no map labels.
```

Original output filename: `exec-536819f5-806b-4ca0-aa27-e3b3cff55482.png`.

### Invention

The following original artwork prompt predates the card name change.

```text
Primary request: YEAR OF PLENTY card. A generous handcrafted harvest basket overflowing with two prominent golden wheat sheaves and soft creamy wool bundles, with a few polished timber logs beside it. The abundant gathered resources form one strong central still life. Fresh green meadow and warm sunshine behind, minimal background. Verdant green, harvest gold and cream color identity. Clearly recognizable wheat and wool, no coins, no writing.
```

Original output filename: `exec-369b700b-234d-4fa6-b93f-7d48b95c7403.png`.

### monopoly

```text
Primary request: MONOPOLY card. A merchant's elegant brass balance scales beside a small open gold coin chest and grouped resource crates at a cozy coastal trading stall. The balance scales and treasure chest form one strong central composition. A rich muted purple cloth drapes beneath them, with a simple blurred harbor market background. Purple, brass and warm timber color identity. Prosperous trade mood, no crown or trophy, no readable signs.
```

Original output filename: `exec-38649254-aaed-4f54-9df7-0e14dc7c6ce6.png`.

### victory

```text
Primary request: VICTORY POINT card. An elegant golden laurel trophy surrounding a bright five-point star stands proudly in front of a grand but cozy island town hall with ivory stone and warm red tile roofs. The golden laurel and star dominate the foreground, large and unmistakable. Soft celebratory sunlight and a calm blue sky. Gold, ivory and sunlit ochre color identity. Refined achievement mood, no coins, no people, no writing.
```

Original output filename: `exec-d5490688-ff03-4c51-aafa-d6f515d1d75f.png`.

## Asset validation

- Visually inspected all five generated illustrations for the requested subject, a distinct dominant visual identity, coherent painterly style, and absence of baked-in labels or numbers.
- Reopened all five delivery WebP files and confirmed 640 × 640 dimensions.
- Measured each delivery file's actual byte size and SHA-256, recorded above.
- No game or browser tests were run as part of this asset-only task; integration and UI validation are tracked by the parent implementation task.
