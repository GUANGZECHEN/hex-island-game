# Optional Richman development cards

## Approved scope

Product Owner approval: 2026-12-11. Architect classification: `complex` under `docs/orchestration/MODEL_ROUTING_POLICY.md`; implementation uses the approved `gpt-6.1-terra` / high route. This document records the user's chosen effects, superseding the earlier exploratory resource-value proposals for this variant.

`richmanCards` is an independent, opt-in Classic rule alongside Harbor Ships and Catch-up. It is selected before a match, retained in complete restart settings and room setup, and included in authoritative state and recovery. Harbor Co-op does not use development cards. Existing Classic games without the option keep their original deck.

## Deck: exactly 25 cards

| Card | Count |
| --- | ---: |
| Equalize Rich / 均富 | 1 |
| Equalize Poor / 均贫 | 1 |
| Monopoly | 1 |
| Swap Terrain / 换地 | 1 |
| Earthquake / 地震 | 1 |
| Hibernate / 冬眠 | 1 |
| Controlled Roll / 遥控骰子 | 1 |
| Road Building | 2 |
| Year of Plenty / Invention | 2 |
| Victory Point | 2 |
| Knight | 12 |

The purchase price remains one wool, one grain and one ore. Cards bought during the current turn cannot be played, and only one non-VP development card may be played per own turn. Except for Controlled Roll, action cards retain their existing roll-or-action timing. VP cards retain ordinary hidden-score behavior. A hibernating player cannot use an action card before their required roll.

## Card effects

### Equalize Rich and Equalize Poor

Both require the caster's resource-hand count to be no more than four below the largest resource-hand count. Development cards are excluded. Freeze all relevant counts before any transfer.

Equalize Rich randomly grants bank resources to every player until each reaches the frozen maximum. Equalize Poor randomly discards resources from every player until each reaches the frozen minimum. The caster is included. The Product Owner explicitly selected random grants and random discards; neither effect opens a player resource-selection prompt. All transfers use the unlimited-bank ledger and authoritative randomness.

### Monopoly, Road Building, Year of Plenty, Victory Point, Knight

Their existing effects remain unchanged. Only their quantities differ in this optional deck.

### Swap Terrain

Permanently exchange the resource terrain kinds of two distinct productive land hexes. Their number tokens, geometric positions, robber position, roads, buildings and ports remain in place. Desert and water are not productive-resource targets. Future production follows the exchanged resource kinds; previous payouts are not recomputed. Update the selected terrain visuals without regenerating the map or resetting the camera. This is an explicit card-authorized local board change under D050, extending D044's ordinary board-stability rule.

### Earthquake

Select a land hex and remove every existing road on its boundary. Process each edge once, including edges shared with neighboring hexes. Each road piece returns to its owner, and that owner independently receives one randomly chosen lumber or brick from the bank for that road. Buildings and ships remain. Recompute Longest Road using the existing award rules.

### Hibernate

Choose another player. Their next turn still includes a normal roll, ordinary resource production and applicable Catch-up, but they cannot use development cards before rolling or perform optional actions afterward. Once mandatory roll consequences are complete, automatically end that turn exactly once. Other players' required discard actions remain available.

When Hibernate is played, the shared public activity line, log and central notice identify the selected target by nickname when available: `${actor} 使用了冬眠卡：${target} 将在下一回合冬眠。`

On seven, all ordinary discard obligations resolve normally. The player who played Hibernate chooses the robber destination, even though it is the sleeping player's turn. The system then randomly chooses a legal victim adjacent to that destination and randomly transfers one of the victim's resources to the sleeping roller. The sleeping roller is excluded from victims; the caster can be a victim when otherwise eligible. If no legal victim exists, there is no theft. Finish the skipped turn after this resolution. The Product Owner explicitly approved caster-controlled destination plus random victim selection, with the resource belonging to the sleeping roller.

Persist public sleep status, caster identity and pending phases through recovery. During the delegated robber phase, authorize and time the caster; spectator and unrelated-player commands remain invalid. Roll visuals and resource-gain metadata still refer to the sleeping roller after automatic advancement.

### Controlled Roll

Use only during the caster's own pre-roll phase. Choose a total from **2, 3, 4, 5, 9, 10, 11, 12**. Record that pending total for the immediately upcoming normal roll. The regular Roll action consumes it, generates a legal two-die pair with that total, and resolves normal production and Catch-up exactly once. Totals 6, 7 and 8 are invalid. The card does not grant an extra roll or extra development-card play.

## Presentation, authority and verification

- Host-authoritative reducers validate every card, condition, target and actor. Online random outcomes use host entropy; local deterministic state retains its existing random stream.
- Public stock exposes only the total remaining deck count. A static reference lists all eleven enabled card types without per-type remaining counts, exhaustion or availability cues; ordinary Classic lists its five enabled types. Following D057 on 2026-12-18, each type name shows its fixed initial full-deck quantity, derived only from the selected mode and unchanged by draws, plays or an empty deck. Public player/spectator projections still omit the per-type stock breakdown. This preserves the Product Owner's 2026-12-12 privacy correction (D052), preventing purchase differences from revealing drawn card identities.
- Desktop card art and hover/focus help describe the selected mode's actual effects. Help text for effects, conditions and timing is in Chinese following the 2026-12-12 request (D055); catalogue, private inventory and play controls share it. D057 omits repeated purchase-turn cooldown and one-action-card-per-turn wording, including its Controlled Roll variant, while retaining specific timing and actual gameplay validation. Mobile keeps compact icons and controls.
- Local, Bot and online paths use the same rules. Bot and timeout helpers complete the delegated robber phase without waiting for the wrong player.
- Verify deck totals, immutable reducer inputs, bank accounting, legal dice pairs, card cooldown, active actor, privacy, pause/recovery, stable terrain/camera updates, road refunds and Longest Road, skipped-turn payout presentation, and restart settings before publication.

No new service, paid infrastructure, authority model or automatic main-branch merge is authorized.
