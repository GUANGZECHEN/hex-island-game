# Illustrated player panels and resource cards

## Approved task and routing

The Product Owner approved the illustrated tabletop concept and asked to implement it on 10 December 2026. Architect classification: `complex`, implemented through the repository's `gpt-6.1-terra` / `high` engineering route. This is a presentation change within the existing game, deployment and infrastructure.

The task follows the project governance, desktop/mobile scope, original-art requirement, separation of rules/UI/networking, public/private projections, D040 unlimited ships and D044 board stability. It does not introduce a rule, authority, map, save format or external service change.

## Presentation

- Use warm ivory paper, restrained gold active-turn emphasis, high-contrast numbers, and the existing six player colors and seat emblems.
- Show public victory points, resource-card totals, development-card totals and played knights in readable illustrated counters. Development-related counters remain conditional on the current ruleset.
- Keep player order stable. An accessible per-player disclosure exposes remaining roads, settlements and cities, longest-route length and award ownership. Ship-enabled modes retain unlimited supply semantics.
- Preserve expanded disclosures, keyboard focus and roster scroll through ordinary state updates. Expanding a player is a local interface operation and does not submit a command or redraw the board.
- Keep the private hand immediately above Actions. Present the five resources as fixed illustrated cards with live HTML labels and quantities. Hide the private hand from spectators and preserve the existing hot-seat handoff.
- Reuse the same original resource artwork in UI resource tokens and costs. Keep compact vector symbols for board SVG/WebGL consumers that require them.
- Use desktop roster scrolling and a horizontally scrollable phone roster instead of reducing the main counts to tiny text.

## Artwork and delivery

The local illustration set comprises wood, brick, wool, wheat, ore, road, settlement, city, ship, resource-card backs, development-card backs, knight and victory-star art. The transparent illustrations are generated from the approved original concept. Asset-specific prompts and provenance are recorded alongside the artwork. Labels and numeric values are never baked into the art.

Production images are local assets fingerprinted by Vite and resolved relative to the deployed base URL. The original vector glyph remains available while each image loads or if it fails. UI assets do not alter the board's geometry, piece models, legal-target shapes or color mapping.

## Acceptance and verification

Verify the following on the actual application, not solely on a large concept sheet:

1. The public counters remain readable at normal browser zoom, including long names and multiple-digit quantities.
2. All six players remain reachable; the page has no horizontal document overflow at 320, 360, 390, 1280 and 1920 pixel widths.
3. Each disclosure can be operated by keyboard and retains its state/focus through an ordinary render.
4. Resource images load from the production base path, card quantities remain live text, and failed art loads retain a usable vector fallback.
5. Classic, ship-enabled Classic and Harbor Co-op expose only their applicable public information. Opponent resource identities and hidden victory points are not added to public panels.
6. Setup/build/Undo continue through the existing action controls, the private hand stays above Actions, and panel interactions preserve the board and camera.
7. TypeScript, the required repository test suite and production compilation pass. Record browser checks and any remaining limitations in the delivery report.

Publication uses the existing `game/mvp` workflow under the standing authorization in AGENTS.md; verify the deployed revision. No automatic merge into `main` is part of this task.

## Follow-up: four-seat desktop roster fit (2026-12-10)

Architect classification: `simple`. This is a localized, reversible presentation change in the existing player roster: it adds no rule, state, privacy, network, persistence or board/camera behavior.

On desktop (`min-width: 1101px`) with exactly four seated players, each player card exposes a compact public overview without opening or scrolling a disclosure. The overview keeps the four applicable public counters in one horizontal row and places remaining roads, houses, cities, optional ships and longest-road length in a second always-visible illustrated row. Primary values remain at least 20px, names remain at least 16px with ellipsis and a full tooltip for long names, public labels remain at least 13px, and useful illustrations remain at least 24px. Longest Road and Largest Army ownership remains visibly marked on the corresponding compact counter and in its accessible label/title.

The existing accessible `<details>` content is retained for ordinary two/three-seat desktop games, mobile widths and five/six-seat games. In the four-seat desktop mode only, the alternate overview is visible and the disclosure is `display:none`, so the same public fields are not exposed twice to assistive technology. This follow-up does not alter the public projection: development and knight counters remain conditional, ship supply remains unlimited where the rules enable it, and no private resource identities are added.

Acceptance includes geometry checks at 1280×720, 1366×768, 1440×900 and 1920×1080: all four cards and their public counters, remaining pieces and longest route are simultaneously visible; the roster and player column do not vertically scroll; names and labels do not increase card height; and the ships-on/off variants retain the correct number of piece columns. Existing mobile and six-seat checks continue to assert horizontal/vertical reachability and roster scrolling. Browser checks depend on the available Chromium runtime; typecheck, build and focused static assertions remain required when a browser is unavailable.

## Follow-up: left roster and header controls (2026-12-11)

Architect classification: `simple`. This localized presentation follow-up keeps the established rules, public projection, authority boundaries and board/camera behavior unchanged.

The four-seat desktop roster keeps public VP, resource-card totals, conditional development/knight counters, longest-road length and award ownership in the left cards. Its compact overview omits remaining roads, houses, cities and optional ships; those counters remain in the ordinary accessible `Pieces left` disclosure DOM for mobile and are visible there, while the private hand's right-side `Pieces left` section remains the authoritative current-player supply. The left desktop track may narrow to approximately 250px while retaining 20px public values, 13px labels, 24px public art, four-seat no-scroll geometry, and distinct emblem/seat-number marks.

At desktop widths, existing management buttons, sound and host pause controls retain their IDs, event handlers, authority visibility and hidden-state behavior, but are relocated into a compact page-header toolbar next to Music. At mobile widths, the same nodes are moved back to their original turn-card/board-clock parents with their readable labels and original surface order. The board clock keeps its timer/player display and dimensions; its desktop pause button is moved to the header while mobile retains it in the clock. The common status, error and connection text remains in the right turn card, so host and guest action/hand surfaces share the same layout footprint. Header controls are hidden before an active game, during lobby/configuration and on the pass-device screen.

The board legend now states `6 / 8: red · 5 / 9: blue · Ports: 3:1 or resource 2:1`; this is a wording clarification only. QA covers desktop compact-overview piece hiding versus retained DOM, public route visibility, four-seat geometry at 1280×640/720 and the existing six-seat/mobile behavior, plus single-DOM ownership and responsive header placement of the relocated controls. Browser assertions depend on CI's Chromium runtime; typecheck, build, unit tests and syntax checks remain required locally.

## Follow-up: uniform desktop compact roster (2026-12-11)

Architect classification: `simple`. This is a localized desktop presentation adjustment with no rules, privacy, network, persistence or board/camera changes.

At desktop widths (`min-width: 1101px`), every 2–6 player roster uses the same compact public card: public counters are followed directly by a visible `Longest road` counter and award marker. The desktop disclosure row is not presented, so `Pieces & route` and `Pieces left` do not add height; remaining-piece counters stay private/right-side and remain in the accessible disclosure DOM for the unchanged mobile layout. Desktop compact values target 18px, names 14px, public labels 11–12px and illustrations 20px, with ellipsis/tooltips for long names. Four-player geometry remains checked at 1280×640/720, 1366×650/768, 1440×900 and 1920×1080; ordinary 2/3/5/6 desktop cards are checked for the same direct route/summary presentation and reachability. Mobile widths retain the existing disclosure, typography and horizontal roster behavior.

## Follow-up: muted blue tokens and simple mobile controls (2026-12-11)

Architect classification: `simple` for each localized presentation adjustment. The Product Owner requested lower saturation for 5/9 blue tokens and reaffirmed the original simple mobile appearance.

The original muted 5/9 numeral and probability-pip ink was `#52748b`. Following the Product Owner's 2026-12-12 request for slightly stronger saturation, the current ink is `#41799e` in both SVG and Three.js, including map previews. SVG token borders use coordinated blue-gray shades: outer `#6a9db6` and inner `#a5c5d1`. Red 6/8 tokens, other numbers, dice colors and player colors keep their existing treatment.

At widths up to 1100px, the player roster returns to the original compact two-column flow. Small vector glyphs and live counts replace illustrated counter tiles, and the private hand and development inventory use inline compact chips without visible raster card faces or decorative resource names. The six player emblems and seat numbers remain visible; public details stay keyboard-accessible, remaining pieces retain their existing availability, and private information remains private. The former horizontal-roster swipe hint is removed. Mobile control locations and ordinary gameplay interactions stay unchanged. This follow-up supersedes the prior illustrated horizontal-roster mobile presentation described above.

Desktop artwork, the 250px roster track, direct Longest road row and four-player no-scroll layout retain their existing sizes and behavior. Responsive browser checks cover 320, 360 and 390px mobile widths alongside the established desktop targets, asserting compact geometry, vector visibility, no document/roster overflow and full player reachability.

## Follow-up: development stock and card help (2026-12-11)

Architect classification: `complex`, because the public stock display crosses the host-authoritative public projection. D049 records the original display; D052 supersedes its per-type disclosure following the Product Owner's 2026-12-12 privacy correction.

The right command column places **Development cards left** directly below the current player's **Pieces left** area and above Actions. Its heading shows only the total number still in the authoritative deck. A static reference lists all five ordinary Classic types, twelve current Richman v2 types or eleven archived Richman v1 types for effect lookup, without individual remaining quantities, exhaustion styles or deck-dependent ordering. As clarified by D057 and amended by D059, each type name includes its fixed original quantity in the full selected-mode/version deck. Those reference counts stay unchanged after any draws or plays, including an empty deck. Buying a card reduces only the live public remaining total; playing an owned card does not return it to the bank. Players and spectators receive deckCount without a per-type breakdown, deck order or individual opponents' card arrays. Legacy breakdown fields are ignored. Modes without development cards omit this panel.

The lower-left ledger now contains only Game log and How to play. The duplicate player/score, generic resource-bank and development-deck summaries are removed. Existing cooperative order controls keep their applicable behavior.

On desktop, hovering or focusing a development card in the bank, private hand or play controls shows its effect, conditions and applicable timing restrictions in Chinese, as requested on 2026-12-12 (D055). The shared description follows the actual Classic, archived Harbor and legacy Pirate rules. D057 removes the repeated purchase-turn cooldown and one-action-card-per-turn boilerplate from that help, including the Controlled Roll variant, while preserving card-specific timing and actual gameplay restrictions. Tooltips stay within the viewport; compact mobile icons and counts remain available without a hover interaction or large card artwork.

Verification covers the public total after purchases/exhaustion, identical other-player/spectator public data for different hidden draws, static mode-specific reference rows, desktop hover/focus, short desktop viewports, compact mobile widths and spectator visibility. Browser evidence is produced by the existing visual QA workflow.

## Follow-up: stable interface updates (2026-12-12)

D053 extends board/camera stability to the surrounding panels. Ordinary rolls and actions preserve unchanged resource icons, card artwork, player tiles and controls. Counters and enabled states update in place, while buttons use current action handlers. Applicable input values, focus, selection, scroll and help remain usable after updates. Explicit changes to the displayed items, a new game or a mode switch may change affected elements. This is a rendering correction; it does not alter game rules or the compact mobile layout.

## Follow-up: selected resources and card effects (2026-12-19)

D061 and D063 update the D058 artwork selection. The hand, building costs and both sides of the desktop Bank / port trades buttons use the same artwork for all five resources, including W1 loose ivory fleece and the original tied golden wheat sheaf. The two Invention choices and the Monopoly picker use the same five illustrations. Both player trade rows, compact mobile controls and image fallbacks use the same upright wheat SVG as the board. Map previews, tile symbols, port signs and resource gains over the board use the original fleece outline and single upright wheat stalk. D059 adds the current Upgrade and Missile card faces and Chinese descriptions; new-game catalogues omit Hibernate and show eleven Knights while retaining 25 total cards. Archived v1 games preserve their original catalogue.

D060 adds shared card notices, the selected resource in Monopoly notices, and desktop board effects for terrain exchange, earthquakes, upgrades and missiles. Exact staging, queue cancellation, reconnect behavior and verification are specified in [DEVELOPMENT_EFFECTS.md](DEVELOPMENT_EFFECTS.md). Mobile keeps its existing compact layout and avoids the elaborate board animations.
