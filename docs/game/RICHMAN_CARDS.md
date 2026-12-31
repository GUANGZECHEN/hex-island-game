# Optional Richman development cards

## Approved scope

Product Owner approval: 2026-12-11, amended 2026-12-19 by D059/D060. Architect classification: `complex` under `docs/orchestration/MODEL_ROUTING_POLICY.md`; implementation uses the approved `gpt-6.1-terra` / high route. This document records the user's chosen effects, superseding the earlier exploratory resource-value proposals for this variant.

`richmanCards` is an independent, opt-in Classic rule alongside Harbor Ships and Catch-up. It is selected before a match, retained in complete restart settings and room setup, and included in authoritative state and recovery. Harbor Co-op does not use development cards. Existing Classic games without the option keep their original deck.

## Version 4 deck with 25 cards (D068, 2026-12-31)

| Card | Count |
| --- | ---: |
| Knight | 7 |
| Gem / 宝石 | 3 |
| Road Building | 3 |
| Invention | 3 |
| Monopoly | 1 |
| Swap Terrain / 换地 | 2 |
| Earthquake / 地震 | 3 |
| Missile / 飞弹 | 3 |

Each player starts with one additional Gem, including bots. A new match with N players has 25 cards in the deck and N in private hands. This opening gift is available before the first normal roll for a chosen resource or later for a combination. Setup remains placement only. Restoring a game preserves its hands exactly.

The purchase price remains one wool, one grain and one ore. Cards bought during the current turn cannot be played, and only one non-VP development card may be played per own turn. Action cards retain their existing roll-or-action timing. There are no VP cards in this deck. The concise Chinese hover descriptions omit the repeated cooldown and one-per-turn wording without changing enforcement.

New matches record `richmanDeckVersion: 4`. Version 3 retains its pre-D068 deck and the Upgrade combination. Version 2 retains 11 Knights, 2 Victory Points, no Gems and its old Missile compensation. A missing version identifies archived version 1, which retains twelve Knights, Hibernate and its original eleven-type catalogue instead of Upgrade and Missile. Recovery preserves existing private cards and deck order; it never silently replaces cards or reshuffles. A restart uses the current deck. Recovery rejects cards and pending effects incompatible with the recorded mode/version.

## Gem combinations

A Gem can claim one chosen bank resource or combine with one eligible older card. Both must predate this turn. A combination consumes both cards together as the turn's single play. Knight moves the robber to a different productive tile, takes all opponents' resources of that tile's type, then uses ordinary theft among eligible neighbors still holding cards. It adds one Knight. Road Building grants up to four roads. Invention grants five freely chosen resources with repeats. Swap Terrain can exchange resources, number tokens or both, even if high numbers become adjacent. Earthquake affects all land tiles touching one vertex, including coastal vertices, and compensates each road once. In version 3 only, Upgrade converts all owned settlements around one hex together at one grain and one ore each, requiring sufficient city pieces. Missile becomes a nuclear strike that destroys one settlement without compensation or one city for two grain and two ore to its owner. Ships are ineligible. Roads stay in place and Longest Road is recalculated. No other combinations are available.

## Ordinary card effects

### Equalize Rich and Equalize Poor (versions 1–3 only)

Both require the caster's resource-hand count to be no more than four below the largest resource-hand count. Development cards are excluded. Freeze all relevant counts before any transfer.

Equalize Rich randomly grants bank resources to every player until each reaches the frozen maximum. Equalize Poor randomly discards resources from every player until each reaches the frozen minimum. The caster is included. The Product Owner explicitly selected random grants and random discards; neither effect opens a player resource-selection prompt. All transfers use the unlimited-bank ledger and authoritative randomness.

### Monopoly, Road Building, Invention, Knight

Their existing effects remain unchanged. Only their quantities differ in this optional deck.

### Swap Terrain

Permanently exchange the resource terrain kinds of two distinct productive land hexes. Their number tokens, geometric positions, robber position, roads, buildings and ports remain in place. Desert and water are not productive-resource targets. Future production follows the exchanged resource kinds; previous payouts are not recomputed. Update the selected terrain visuals without regenerating the map or resetting the camera. This is an explicit card-authorized local board change under D050, extending D044's ordinary board-stability rule.

### Earthquake

Select a land hex and remove every existing road on its boundary. Process each edge once, including edges shared with neighboring hexes. Each road piece returns to its owner, and that owner independently receives one randomly chosen lumber or brick from the bank for that road. Buildings and ships remain. Recompute Longest Road using the existing award rules.

### Upgrade (versions 2–3 only)

Choose one of your own settlements and pay one grain plus one ore in addition to consuming the development card. An available city piece is required. Replace the settlement with your city on the same vertex; ownership, roads and port access remain. The resulting city has ordinary city victory points and production. Invalid targets, insufficient resources or absent city supply reject the entire command without spending anything.

### Missile

Choose any city on the board, including your own if desired. Replace it with a settlement of the same owner and immediately give that owner one grain plus one ore from the unlimited bank. Return the city piece to its owner. No extra resource cost is charged to the caster.

The Product Owner explicitly confirmed that a target remains legal when its owner has no settlement pieces left: Missile may temporarily leave more than five settlements on the board. Available settlement supply stays nonnegative and equals `max(0, 5 - owned settlements on the board)`. Both later Upgrade cards and ordinary city construction recalculate this supply, so reducing six settlements to five still leaves zero available, while reducing five to four restores one. Normal fresh settlement construction cannot exceed its supply. Victory points and production follow the resulting settlement; roads and ports retain their existing positions and ownership.

### Hibernate (archived version 1 only)

Hibernate is neither dealt nor playable in versions 2 through 4. The following behavior is retained only so existing version 1 games and pending effects can finish without changing players' owned cards.

Choose another player. Their next turn still includes a normal roll, ordinary resource production and applicable Catch-up, but they cannot use development cards before rolling or perform optional actions afterward. Once mandatory roll consequences are complete, automatically end that turn exactly once. Other players' required discard actions remain available.

When Hibernate is played, the shared public activity line, log and central notice identify the selected target by nickname when available: `${actor} 使用了冬眠卡：${target} 将在下一回合冬眠。`

On seven, all ordinary discard obligations resolve normally. The player who played Hibernate chooses the robber destination, even though it is the sleeping player's turn. The system then randomly chooses a legal victim adjacent to that destination and randomly transfers one of the victim's resources to the sleeping roller. The sleeping roller is excluded from victims; the caster can be a victim when otherwise eligible. If no legal victim exists, there is no theft. Finish the skipped turn after this resolution. The Product Owner explicitly approved caster-controlled destination plus random victim selection, with the resource belonging to the sleeping roller.

Persist public sleep status, caster identity and pending phases through recovery. During the delegated robber phase, authorize and time the caster; spectator and unrelated-player commands remain invalid. Roll visuals and resource-gain metadata still refer to the sleeping roller after automatic advancement.

### Controlled Roll (versions 1–3 only)

Use only during the caster's own pre-roll phase. Choose a total from **2, 3, 4, 5, 9, 10, 11, 12**. Record that pending total for the immediately upcoming normal roll. The regular Roll action consumes it, generates a legal two-die pair with that total, and resolves normal production and Catch-up exactly once. Totals 6, 7 and 8 are invalid. The card does not grant an extra roll or extra development-card play.

## Presentation, authority and verification

- Host-authoritative reducers validate every card, condition, target and actor. Online random outcomes use host entropy; local deterministic state retains its existing random stream.
- Public stock exposes only the total remaining deck count. A static reference lists twelve enabled types for current Richman v2, eleven for archived v1, or five for ordinary Classic, without per-type remaining counts, exhaustion or availability cues. Following D057, each type name shows its fixed initial full-deck quantity, derived only from mode/version and unchanged by draws, plays or an empty deck. Public player/spectator projections still omit the per-type stock breakdown. This preserves D052's draw-privacy correction.
- Desktop card art and hover/focus help describe the selected mode's actual effects. Help text for effects, conditions and timing is in Chinese following the 2026-12-12 request (D055); catalogue, private inventory and play controls share it. D057 omits repeated purchase-turn cooldown and one-action-card-per-turn wording, including its Controlled Roll variant, while retaining specific timing and actual gameplay validation. Mobile keeps compact icons and controls.
- All card plays receive a shared public notice. Monopoly includes its selected resource's name and icon. Desktop 3D/SVG effects follow [DEVELOPMENT_EFFECTS.md](DEVELOPMENT_EFFECTS.md), including two target flashes for Swap Terrain, Earthquake and Upgrade and a falling Missile with an explosion and smoke revealing a settlement. Mobile remains compact.
- Local, Bot and online paths use the same rules. Bots consider legal Upgrade and Missile targets; archived Hibernate and delegated robber handling remain version-aware.
- Verify deck totals and versions, immutable command rejection, exact Upgrade cost, Missile compensation and over-cap piece accounting, malformed network targets, card cooldown, public-only metadata, pause/recovery, initial/reconnect baseline suppression, queued visual transitions, stable terrain/camera updates, and restart settings before publication.

No new service, paid infrastructure, authority model or automatic main-branch merge is authorized.
