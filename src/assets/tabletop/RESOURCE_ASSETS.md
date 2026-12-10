# Resource illustration assets

Created for the Product Owner-approved player-panel and resource-card art upgrade on 2026-12-10 (Asia/Shanghai).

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

