# Tabletop UI illustrations

The thirteen original panel illustrations implement the Product Owner-approved player-panel concept. Their production files are the `.webp` images in this directory; the `.png` names in the generation records identify source outputs, not runtime files. The resource panels use W1 loose ivory fleece and the original tied golden wheat sheaf. The board retains its original wool and wheat symbols.

| Runtime file | Meaning |
| --- | --- |
| `wood.webp` | Lumber / wood |
| `brick.webp` | Brick |
| `wool.webp` | Wool |
| `wheat.webp` | Grain / wheat |
| `ore.webp` | Ore |
| `road.webp` | Road piece |
| `settlement.webp` | Settlement piece |
| `city.webp` | City piece |
| `ship.webp` | Harbor ship |
| `cards.webp` | Aggregate resource-card backs |
| `development.webp` | Aggregate development-card backs |
| `knight.webp` | Played knight count |
| `victory.webp` | Public victory points |

The images were generated with built-in imagegen from the approved original art concepts. [Resource prompts](RESOURCE_ASSETS.md) and [piece prompts](PIECE_ASSETS.md) preserve the full final prompts and reference descriptions, including the W1 replacement and restored wheat. The generated PNG originals were retained separately; the application ships compact 512 × 512 WebP derivatives at quality 88 with transparency. Conversion resamples and encodes the generated artwork; it adds no labels, counts or new drawn content.

All quantities and labels remain live HTML. Player ownership uses the existing seat-color frame and emblem; these neutral UI illustrations do not recolor or replace the player's 3D board pieces. Resource and action SVGs provide the load/error fallback. Runtime URLs are defined by literal `new URL(..., import.meta.url)` expressions in `src/game/ui/tabletop-art.ts`, allowing Vite to fingerprint them and respect the deployment base path.

## Development card faces

The `dev-*.webp` files are square 640 × 640 full-bleed development-card illustrations. Production prompts, original output names, delivery sizes and checksums are documented in [Development Card Art](../../../docs/game/DEVELOPMENT_CARD_ART.md) for the five original types and [Richman Card Art](../../../docs/game/RICHMAN_CARD_ART.md) for the optional types. Richman v2 adds Upgrade and Missile and retains Hibernate artwork only for archived v1 games. Card names, counts, availability and desktop hover help remain live UI; mobile retains its compact controls.
