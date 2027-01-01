# Development-card presentation

Approved 2026-12-19, D060. Updated 2026-12-20, D065. Architect classification: complex; engineering route `gpt-6.1-terra` / high. Rule semantics and deck compatibility are specified in [RICHMAN_CARDS.md](RICHMAN_CARDS.md).

## Visible results

Every played action card has a shared public notice. Monopoly includes the selected resource name and icon. Starting a desktop effect dismisses an overlapping centered turn announcement so the target remains visible; ordinary turn cues keep their existing behavior. Desktop widths above 1100px additionally present the following in both Three.js and SVG rendering:

| Card | Sequence |
| --- | --- |
| Swap Terrain | Both target hexes flash twice; the resource terrain visuals arc across the board to exchange locations. Number tokens, robber, roads, buildings and ports stay in place. |
| Earthquake | Target hex flashes twice; its removed boundary roads split into fragments and slowly fade. Unaffected roads and all buildings remain. |
| Upgrade | The selected settlement flashes twice, then becomes its owner's city. |
| Missile | A missile descends directly above the chosen city; an explosion and smoke reveal the same owner's settlement. |

Flash phases are 240ms, separated by 180ms. Terrain flight is 1100ms, earthquake fragmentation is 1500ms and upgrading is 600ms. Missile descent is 700ms, its explosion is 350ms and clearing smoke is 1100ms. The presentation clock starts at the first animation frame and bounds frame advancement after a long main-thread stall, so unseen layout time cannot consume the flashes. Terminal reveal frames retain the result and cannot briefly resurrect the original piece. Replacement city scaling matches the real model. Mobile retains compact controls without elaborate board effects; reduced motion uses a brief static indication.

## Authoritative public event

The successful reducer emits `lastDevelopmentEffect`: a monotonically numbered played-card sequence, actor, turn, card and only the public target data required for its effect. This can include Monopoly's resource, selected hexes/vertex and Earthquake's removed road IDs and owners. Private hands, deck order and per-type remaining stock are excluded.

Host and local play resolve the rule immediately and exactly once. Effects only present that outcome; they issue no commands and do not change resources, piece counts, clocks or turn order. Strict command, recovery and public projection validation checks target types and mode/deck-version compatibility.

## Staging and lifecycle

The UI holds the pre-play scene during the card notice (1900 ms) and its exit (240 ms). Removal of the notice starts the board effect. The animation clock starts on the first frame after removal. During this interval, later activity, turn and victory notices wait for the animation to finish. A queued animated card receives its own notice only after the previous board effect has ended. Cancellation during the notice removes the notice and clears its timer along with the staged scene.

The UI requests presentation before applying the normal resulting board view. Each queue item holds its own before/after scenes, so later authoritative snapshots cannot skip an intermediate result. SVG owner labels and seat colors are read from that staged scene's players rather than a newly restarted game's global player list.

Initial snapshots and the first accepted snapshot after reconnect establish a baseline and do not replay earlier effects. Duplicate sequences are ignored. The network callback marks baselines explicitly, including spectator reconnect and a reconnect missing exactly one revision. Reset, restart, Undo, renderer changes, hidden pages, context loss and disposal clear presentation and restore the latest applicable state. Original object transforms and visibility are restored on cancellation before normal reconciliation. Existing board identity and camera position remain stable.

## Verification

Focused tests exercise the pure timeline and actual scene-object transforms, visibility, opacity, replacement scale and terminal reveal boundaries. SVG tests cover the corresponding phase boundaries. Rule/network tests cover costs, compensation, overflowing settlement supply, strict target validation, legacy deck recovery and public metadata.

`scripts/qa-development-effects.mjs`, called by the existing Richman browser gate, traces rendered phases and captures screenshots for both renderers. It checks the notice and effect on separate frames, pre-play building visibility, cancellation during the notice, flash phases, actual movement and fading, fixed number-token world coordinates, building changes, queued plays, cancellation, compact mobile and reduced motion. The Richman UI gate also covers live guest and spectator notice sequencing, initial/reconnect baseline suppression and cancelling a six-player staged scene after restarting with two players. Passing execution evidence is reported with the delivery; the presence of a script alone is not a claim that browser validation ran.
