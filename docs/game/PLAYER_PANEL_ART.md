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
