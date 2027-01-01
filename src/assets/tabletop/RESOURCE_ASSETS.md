# Resource illustration assets

Created for the Product Owner-approved player-panel and resource-card art upgrade on 2026-12-10 (Asia/Shanghai).

## Current W1/G2 selection (2026-12-19)

D061 selects W1, the loose ivory fleece at the upper left of comparison sheet `exec-4a404b6d-906d-4633-bbb0-cbb3ec6e5c13.png`. D064 uses G2 crossed golden wheat ears wherever the illustrated wheat appears, including the hand, costs and development choices. Bank and port exchanges use line icons for every resource. All wheat line icons retain the upright stalk. The map, including ports and previews, keeps the original fleece outline and upright wheat stalk from revision 089fd69.

Both illustrations use the built-in imagegen tool with the comparison sheet as reference. Delivery processing resizes and encodes the generated artwork as transparent 512 × 512 WebP at quality 88. The game renders its own labels and counts.

| Runtime asset | Selected source PNG | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| wool.webp | exec-6e58b654-5884-4e72-a076-ff274f03d561.png | 36492 | `2c9c27ae2e14432b4e5ddf880d67cc2379b37117674ef630bc9a964107e27c91` |
| wheat.webp | exec-7cd443c2-bc5f-40fa-9e19-47bd2f9dd8ba.png | 54198 | `e7f2eabc56c63dfa20afa79af3f5706885adf032fc4dfa9285adc767bb0181d0` |

### W1 final extraction prompt

```text
Use case: background-extraction. Edit target: the large W1 icon in the upper LEFT of this reference sheet. Extract only this exact single fluffy mound of loose, unspun sheep fleece as a square transparent game resource icon. Keep the original proportions, warm ivory palette, painterly tactile strands, rounded high tuft at back, two flanking tufts and the small spiral lock overlapping in front, with warm taupe inner shadows. Preserve the graphic silhouette and natural contrast on a light interface. Center the complete object with about 7% transparent margin on each side. Clean true alpha, no colored halos, no stray pixels, no floor or broad shadow. Remove the sheet, letters, labels, thumbnail and all other objects. No band, no yarn, no animal, no text.
```

### G2 final recreation prompt

```text
Use case: precise-object-edit. Asset type: production resource icon for the existing cozy tabletop browser game. The reference is the approved comparison sheet; the user selected ONLY G2, the two crossed wheat ears in the LOWER MIDDLE. Recreate that chosen G2 object faithfully as ONE isolated icon: exactly two gracefully crossed honey-gold ripe wheat ears on long slender golden stems, the left ear taller, naturally tapered large distinct kernels, modest fine awns and soft painterly highlights, no binding cord, no extra third ear. Match G2's shape and warm refined hand-painted tabletop illustration. Square 1024 by 1024 image, TRUE transparent background with clean alpha edges, centered object occupying about 84 percent of canvas and every tip/stem fully visible. Strong clean silhouette readable at32pixels, natural matte gold and ochre rather than metal or orange plastic. No scene, leaves, other comparison specimens, thumbnail, G2 label, text, letters, logo, watermark, frame, or background.
```

## Superseded W3 wool artwork

D058 originally used `exec-15d1c700-17fb-4435-95b0-97a24c920908.png` for wool. D061 replaces it with W1.

### Previous W3 recreation prompt

```text
Use case: precise-object-edit. Asset type: production resource icon for the existing cozy tabletop browser game. The reference is the approved comparison sheet; the user selected ONLY W3, the large sheep-wool roll in the UPPER RIGHT. Recreate that chosen W3 object faithfully as ONE isolated icon: a horizontal gently angled compact roll of soft ivory sheep fleece, fluffy broad curled wool at the two ends, one wide simple warm tan kraft-paper band wrapped around the middle, no printing. Match the exact warm painterly tactile appearance, proportions and material of the W3 concept. Square 1024 by 1024 image, TRUE transparent background with clean alpha edges, object centered occupying about 84 percent of the canvas with generous uncut margin, slight three-quarter view. Keep the cream wool distinguishable against a light UI through subtle taupe/cool-gray creases and a clear soft silhouette. No sheep face or animal, no yarn ball, no other reference objects, no comparison sheet, no small repeated thumbnail, no W3 text, no lettering, no frame, no background, no broad cast shadow. A tiny contained contact shadow is okay. Preserve the selected W3 design; avoid glossy plastic and over-yellow pastry-like material.
```

Initial W3 source: `exec-89170e69-8469-4162-98ad-3e8cb3f34c3b.png`.

### W3 final edge-cleanup prompt

```text
Use case: precise-object-edit. Carefully clean ONLY the cutout boundary of this already approved W3 wool-roll icon. Preserve the exact object, silhouette, position, paper-band shape, ivory wool curls, colors, lighting and painterly texture. Remove every isolated red/yellow/green pixel fleck and colored matte fringe around or just outside the silhouette. There must be NO colored dots, neon outlines, random debris or colored anti-aliasing. Use an exceptionally clean smooth natural ivory/tan boundary with proper transparent anti-aliasing; any exterior wisps must be ivory and attached to the object. TRUE transparent background. Keep the entire original square composition and generous margins. Do not add a shadow, background, text, objects or redesign. All fully exterior pixels must be alpha zero. The output will be a polished production game icon on a light UI.
```

## Original December 10 asset records


## Provenance

- Method: built-in `image_gen` reference-based image extraction/recreation, one call per final asset.
- Reference: the approved player-panel art concept generated in the same conversation (source file `exec-e18d1140-4730-46f0-ac48-3075b2c13154.png`).
- Generated PNGs are copied without pixel edits. Each is 1254 × 1254 RGBA with transparent pixels and opaque illustrated content.
- All labels, counts, card frames, and interaction state belong to the live UI; none is baked into these assets.
- Source originals remain in the generating workspace. These production copies are part of the game repository.

## Files

| File | Meaning |
| --- | --- |
| `wood.png` | Three stacked logs, ringed cut ends and green leaves |
| `brick.png` | Terracotta brick stack |
| `wool.png` | Ivory fleece bundle, no animal anatomy or yarn ball |
| `wheat.png` | Tied golden wheat sheaf |
| `ore.png` | Three angular slate-blue mineral rocks |

## Validation

Each delivered image was visually inspected against the approved concept for subject identity, a strong silhouette, absence of embedded labels and backgrounds, and consistent painted material style. Alpha extrema and content bounds were inspected programmatically; each contains both transparent and opaque pixels and keeps the object within the canvas. UI readability at actual display sizes is validated by the integration/browser QA pass.

## Exact final prompts

### wood.png

```text
Use case: precise-object-edit / production game asset extraction. The provided reference image is an approved visual concept. Faithfully recreate ONLY the specified resource object from that concept as one isolated production UI illustration. Match the reference's premium cozy European tabletop style: softly painted tactile miniature, warm light from upper left, clean substantial outline, detailed but calm materials. Square 1024x1024 canvas. TRUE TRANSPARENT BACKGROUND and clean alpha edges. The isolated object occupies about 84% of the width and height with a small clear margin, centered, three-quarter view. At 28–36px it must still have a bold recognizable silhouette. A subtle small contained ground shadow is acceptable. No scene, landscape, ground patch, large cast shadow, paper, card frame, border, letters, numbers, logo, watermark, UI, or extra unrelated objects. Do not recreate the concept sheet. Keep the object completely within the canvas. Subject: exactly three chunky cut wood logs in a compact stack, rich warm brown bark, honey-colored cut ends with visible tree rings, just two tiny green leaves as an accent. The log ends face forward-left. Logs must read as usable wood and fill the square compactly. Use the log appearance from the WOOD card in the reference.
```

### brick.png

```text
Use case: precise-object-edit / production game asset extraction. The provided reference image is an approved visual concept. Faithfully recreate ONLY the specified resource object from that concept as one isolated production UI illustration. Match the reference's premium cozy European tabletop style: softly painted tactile miniature, warm light from upper left, clean substantial outline, detailed but calm materials. Square 1024x1024 canvas. TRUE TRANSPARENT BACKGROUND and clean alpha edges. The isolated object occupies about 84% of the width and height with a small clear margin, centered, three-quarter view. At 28–36px it must still have a bold recognizable silhouette. A subtle small contained ground shadow is acceptable. No scene, landscape, ground patch, large cast shadow, paper, card frame, border, letters, numbers, logo, watermark, UI, or extra unrelated objects. Do not recreate the concept sheet. Keep the object completely within the canvas. Subject: a compact neat stack of four chunky terracotta bricks. Rich burnt-orange clay, clearly rectangular cuboids with softly worn corners and subtly rough surfaces. Use the brick appearance from the BRICK card in the reference. No loose rubble, rocks, mountains or leaves. Strong clean stepped silhouette.
```

### wool.png

```text
Use case: precise-object-edit / production game asset extraction. The provided reference image is an approved visual concept. Faithfully recreate ONLY the specified resource object from that concept as one isolated production UI illustration. Match the reference's premium cozy European tabletop style: softly painted tactile miniature, warm light from upper left, clean substantial outline, detailed but calm materials. Square 1024x1024 canvas. TRUE TRANSPARENT BACKGROUND and clean alpha edges. The isolated object occupies about 84% of the width and height with a small clear margin, centered, three-quarter view. At 28–36px it must still have a bold recognizable silhouette. A subtle small contained ground shadow is acceptable. No scene, landscape, ground patch, large cast shadow, paper, card frame, border, letters, numbers, logo, watermark, UI, or extra unrelated objects. Do not recreate the concept sheet. Keep the object completely within the canvas. Subject: one compact fluffy ivory wool fleece bundle with soft sculpted curly locks, subtle cream/beige internal shading so the white wool remains visible on a light paper card. Use the WOOL resource in the reference. Clearly a tuft of shorn wool, not a sheep, not an animal face, not a yarn ball, not rolled string. Bold rounded cloudlike silhouette with a few large curls, no detached wisps.
```

### wheat.png

```text
Use case: precise-object-edit / production game asset extraction. The provided reference image is an approved visual concept. Faithfully recreate ONLY the specified resource object from that concept as one isolated production UI illustration. Match the reference's premium cozy European tabletop style: softly painted tactile miniature, warm light from upper left, clean substantial outline, detailed but calm materials. Square 1024x1024 canvas. TRUE TRANSPARENT BACKGROUND and clean alpha edges. The isolated object occupies about 84% of the width and height with a small clear margin, centered, three-quarter view. At 28–36px it must still have a bold recognizable silhouette. A subtle small contained ground shadow is acceptable. No scene, landscape, ground patch, large cast shadow, paper, card frame, border, letters, numbers, logo, watermark, UI, or extra unrelated objects. Do not recreate the concept sheet. Keep the object completely within the canvas. Subject: one compact tied golden wheat sheaf with a thick bundle of stalks and about seven large full wheat heads that fan outward just enough for a bold silhouette. A warm natural cord tied around the lower middle. Use the golden wheat appearance from the WHEAT card in the reference. Avoid excessive thin hairs or tiny loose stalks; emphasize the wheat kernels as strong large shapes. No leaves or background grass.
```

### ore.png

```text
Use case: precise-object-edit / production game asset extraction. The provided reference image is an approved visual concept. Faithfully recreate ONLY the specified resource object from that concept as one isolated production UI illustration. Match the reference's premium cozy European tabletop style: softly painted tactile miniature, warm light from upper left, clean substantial outline, detailed but calm materials. Square 1024x1024 canvas. TRUE TRANSPARENT BACKGROUND and clean alpha edges. The isolated object occupies about 84% of the width and height with a small clear margin, centered, three-quarter view. At 28–36px it must still have a bold recognizable silhouette. A subtle small contained ground shadow is acceptable. No scene, landscape, ground patch, large cast shadow, paper, card frame, border, letters, numbers, logo, watermark, UI, or extra unrelated objects. Do not recreate the concept sheet. Keep the object completely within the canvas. Subject: exactly three angular dark slate mineral ore rocks in a compact triangular group, clear large blue-gray facets, darker side planes, slightly warm lit edges. Use the ORE rock appearance from the reference card. Bold crystalline rock silhouettes, dark gray rather than bright gemstone colors; no clay orange, rectangular bricks, mine scenery, ground patch, tiny pebbles or rubble. The three stones overlap so they read as a single compact resource icon.
```

