# Decision log

Dates are not supplied in the task specification and are recorded as unknown; they must not be inferred. Technical validation remains pending where stated.

| ID | Decision | Status | Date |
| --- | --- | --- | --- |
| D001 | Three-role development model. | Approved | Unknown |
| D002 | First-version product scope. | Approved | Unknown |
| D003 | GitHub is the source of truth for code and approved documentation. | Recorded as project decision | Unknown |
| D004 | Design principles are mandatory for Codex development. | Recorded as project decision | Unknown |
| D005 | Serverless or low-infrastructure multiplayer is a preference. | Preference; technical validation pending | Unknown |

## Task 00-03 approved decisions

D006: The website may be public; private rooms require a valid invitation or capability, and the website URL alone grants no private-room access.
D007: Evaluate Cloudflare Workers and SQLite-backed Durable Objects for signaling and temporary room coordination; keep actual game traffic peer-to-peer through WebRTC where practical.
D008: The intended game-state architecture is host-authoritative; implementing game state is outside Task 00-03.

## Task ORCH-003 approved decision

D009: The Architect owns engineering-task classification. Simple routes to gpt-5.6-luna with high reasoning; complex routes to gpt-6.1-terra with high reasoning; decision does not start a coding agent. Failures do not trigger automatic model escalation; reclassification requires an explicit Architect decision.

## Task ORCH-004 approved decision

D010: Use a cloud-only GitHub-hosted controller and OpenAI Agents API hosted sandbox for the issue executor. The trusted controller retains credentials and publishes validated changes; the sandbox does not receive those credentials. Disable the legacy self-hosted automatic issue trigger. No automatic merge, model escalation or coding-task rerun is authorized.

## ORCH-004 session spend controls

D011: Agents API coding sessions have Product Owner-approved limits of USD 0.50 for simple tasks and USD 2.00 for complex tasks; decision tasks create no session. A separate project-level monthly hard spend limit is required before activation. Cap exhaustion must not trigger a retry, higher cap or model change.

## GAME-MVP multiplayer transport decision

D012: Replace browser-to-browser WebRTC gameplay transport with authenticated WebSocket relay through Cloudflare Workers and SQLite-backed Durable Objects. Keep the game host-authoritative: the host browser owns gameplay state, entropy, validation and per-player projections; the Durable Object owns room authentication, membership, expiry and bounded message routing. Keep the transport replaceable so a future backend can move away from Cloudflare without rewriting game rules. No TURN, STUN or ICE is required for the standard multiplayer path.


## GAME-MVP recovery decision

D013: Persist the host-produced latest authoritative game checkpoint plus the most recent three completed-round checkpoints in the room Durable Object. The Durable Object remains non-authoritative for gameplay: it stores and returns checkpoints but does not evaluate rules or advance state. Original room/seat capabilities are retained locally so the original players can reclaim their seats after page closure. A recovered game remains paused until all original players reconnect and the host explicitly selects a saved checkpoint to resume.


## GAME-MVP QA availability decision

D014: Give rooms a 48-hour lifetime. Keep automatic browser reconnection running for the room lifetime: fast retries first, then 30-second and 60-second background retries. Use a dedicated persistent `hex-island-signaling-qa` Cloudflare Worker and Durable Object namespace for unmerged QA when repository Cloudflare deployment credentials are configured; retain the existing ~50-minute Quick Tunnel path only as a credential-free fallback. The persistent QA Worker must remain separate from the production Worker name and storage.


## GAME-MVP player-count and spectator decision

D015: Standard remote games support 2–4 players. A game may start when all currently seated players are connected and ready and the seat count is between two and four. Before game start, a valid invitation may claim an available player seat up to four total seats. After game start, a valid invitation without an existing seat capability joins as a spectator. Spectators receive only the public projection, cannot ready or submit gameplay commands, do not occupy/recover seats, and do not block saved-game resume. The room transport remains bounded to 12 simultaneous WebSocket connections total. **Superseded for player-count/board-version scope by D016.**

## GAME-MVP 5–6 player board decision

D016: At room creation the host chooses either the standard board for 2–4 players or an expanded board for 5–6 players. The expanded board inserts one five-hex column in the horizontal direction, producing column sizes 3–4–5–5–4–3 (24 hexes total), and contains two deserts. The selected board version is part of authoritative game/recovery state and determines pre-game seat capacity. Existing base-game turn, build, trade, development-card, victory and spectator rules continue unless separately changed.


## Local test-bot decision

D017: Offline/local play may optionally run a deterministic test bot only in a fixed two-player configuration: Player 1 is the human viewer and Player 2 is the bot. The bot exists to exercise gameplay and UI flows without a second person. It must use the same deterministic game-rule reducers as human actions, use no external AI/model/API service, incur no model cost, and must not be connected to private-room multiplayer, WebSocket transport, spectator access or recovery authority. Remote multiplayer continues to have no AI opponents. **Superseded for local bot count by D018.**

## Two-bot local test-mode decision

D018: Offline/local play additionally supports a fixed three-player test mode with Player 1 as the only human viewer and Bot 1 / Bot 2 as deterministic automated players. The existing one-bot two-player mode remains available. All local test bots use the same game-rule reducers and the same local-only constraints from D017; no bot participates in private-room multiplayer, WebSocket transport, spectator access or saved-room recovery.


## Expanded local-bot decision

D019: Offline/local play supports selecting one through five deterministic test bots, with Player 1 as the only human viewer. The selected bot count determines total local player count as Player 1 plus those bots. One through three bots use the standard board (2–4 total players); four or five bots automatically use the expanded 5–6 player board (5–6 total players). The local-only, deterministic, same-reducer and no-external-AI constraints from D017/D018 continue unchanged. This supersedes D018 for local bot count and board-selection behavior.

## Harbor-order cooperative mode

D020 (2026-11-15): Add Harbor Co-op as a separate two-player ruleset alongside Classic, supporting online two-human, local hotseat and local one-human-plus-one-bot play. Keep existing map, production, building, trading and rendering foundations. Shared timed orders are fulfilled through connected road networks; the team wins or loses together. Preserve private hands, host authority, spectator restrictions, recovery and same-room restart. The cooperative bot is deterministic, local-only and uses no external AI service. Implementation classification: complex. First-play balance defaults and cooperative card/robber adaptations are documented in docs/harbor-coop.md; balance tuning remains open to Product Owner playtesting. No automatic merge into main is authorized.

## Harbor cooperative revision 2 (2026-11-16)

The Product Owner approved paid trade stations at vertices with roads from both players, one card sent per player per own turn per station, asymmetric two-placement openings (Player 1 settlement plus two roads each time; Player 2 city without roads), and a finite twelve-order campaign requiring ten successes. The first order is visible during setup, requires two resource types and allows seven complete team rounds. New orders arrive every three rounds with increasing cargo and decreasing deadlines. Details and explicit numerical tuning choices are in docs/harbor-coop.md; existing version-1 saves retain their original rules until restart. Classic, host authority, separate hands, online/local/Bot support and infrastructure permissions remain unchanged.

### 2026-11-16: Cooperative road ownership

The Product Owner explicitly requires that a partner's buildings and roads cannot support the acting player's road construction. New Harbor v2 games apply this to paid roads and development-card free roads, UI target validation, the host authority and the teammate Bot. A trade station permits bounded gifts only and is not a road anchor. Transport routes to ports remain shared as previously approved. Classic and saved Harbor v1 campaigns retain their existing rules.

### 2026-11-16: Own-road shipping and resource-only seven

The Product Owner superseded shared-road shipping for Harbor v2: both players must use only their own roads to Load. Trade stations remain the sole capped resource-transfer facility and confer no borrowed-road access. The request for a random one-resource grant to both players on seven was clarified twice: there is no discard and no robber movement; the roll immediately enters normal actions after the awards. Knight still uses its existing movement, without a bonus.

Implementation classification: complex. Reuse host-owned entropy, shared deterministic reducers, existing public snapshots and checkpoints; publish only the two new awards, never remaining private hands. Enforce resource conservation with finite-bank shortage handling. Preserve Classic, archived v1 rules and already-recorded in-progress recovery subphases. Unit tests and real-browser checks must exercise ownership rejection, reward visibility, duplicate commands, reconnect and bank shortage before publication. Scope and architecture remain unchanged; no automatic main merge.


## 2026-11-18 optional Classic rules and visual dice pass

D021: The Product Owner approved host-selected optional Catch-up and Harbor Ships rules in Classic only, off by default, public in the lobby and authoritative snapshots and recovery. Catch-up awards actual bank-stock resources after the disadvantaged player's own roll with host-owned randomness (leader >=5, trailing roller <=3; two distinct resources when leader >=6). Harbor Ships cost 3 lumber, 3 brick and 3 ore, require prior port ownership and a legally connected port vertex, yield one VP plus settlement-level production/port trade rights, prevent adjacent construction and cannot anchor/extend a road. Existing Harbor Co-op play is left intact.

D022: The Product Owner approved changing dice to real on-board dice with red recessed 1/4 pips and blue recessed 2/3/5/6 pips, a raised roll surface, collision sounds with local mute control, larger per-resource gain badges, and smaller cities without two elongated windows. Dice animation must immediately dismiss the turn notice and preserve the existing camera and all game rules.

## 2026-11-19: finite ship supply and polished isometric dice

D023: The Product Owner limits optional Classic Harbor Ships to **two per player**. The rule reducer rejects any third ship and the public and private player panels show remaining ship pieces (2, 1, 0); no new hidden inventory, network fields or persistence are needed. Undo restores a piece through the existing game-state snapshot, and restarting a match restores two. Harbor Co-op remains unaffected.

D024: Dice remain real 3D cubes with exactly the host-authoritative top faces, but use an angled three-face presentation: top and two visible lateral faces under the default camera as well as the existing Top view. Dice-specific camera-aware orientation and shallow die tilting change the art only, never the game camera or random outcomes. Clearcoat rounded bevels, warm/cool edge highlights and recessed dot details improve the material depth. Existing reduced-motion preference, resources, 2D fallback and local clatter audio remain.

## 2026-11-19: Harbor ships are independent of roads

D025: The Product Owner explicitly removed the own-road-connection prerequisite for optional Classic Harbor Ships. A player who already owns a port may build each of their two ships on any vacant, legally spaced port vertex, with no connecting road. Keep 3 lumber + 3 brick + 3 ore cost, settlement-distance spacing, two-ship cap, 1 VP, settlement-level production, port-trade benefit, and the rule that ships cannot anchor or extend roads. This supersedes only D021's road requirement; Harbor Co-op construction/Load rules remain unchanged.

## 2026-11-20: Harbor Ship cost reduction

D026: The Product Owner changed the optional Classic Harbor Ships cost from 3 lumber + 3 brick + 3 ore to **2 lumber + 2 brick + 3 ore**. The port-ownership prerequisite, no-road remote placement, building distance, supply cap of two ships per player, 1 VP and other benefits are unchanged. This supersedes the ship-cost terms in D021 and D025 only. The authoritative reducer, Actions affordability, resource display and tests must apply the same cost. D034 supersedes this decision for the current ship cost only; all non-cost terms remain in force.

## 2026-11-20: mandatory 30-second player inactivity clock

D027: The Product Owner requires a shared 30-second per-player inactivity timer, prominently visible at the upper-right of the game board. Any genuine click/touch/keyboard interaction or accepted game command resets that player's timer. To keep the game playable when a player is inactive, the host-authoritative rules advance phases with existing valid fallback commands; the action phase passes the turn, while forced setup/discard/roll/robber stages use deterministic legal choices. Everyone sees the same host-owned timer including spectators; simultaneous discards have independent timers. Local play follows the same behavior. Existing rooms, authority, private-hand boundaries and services are unchanged.

The duration and interaction-reset terms of D027 are superseded by D028.

## 2026-11-21 effective action clock

D028: The Product Owner increased each operation window to 45 seconds and requires a successful effective game action before the clock refreshes. Construction and an actually completed trade count; proposing a trade alone does not. UI interaction, camera movement, draft edits, cancelled or rejected offers, Undo, and illegal, stale or repeated commands grant no additional time. Existing legal phase progress, development-card actions and Harbor resource delivery also count. An accepted domestic trade refreshes the active proposer even when the accepting player sends the command. Simultaneous discard windows remain independent. The host owns online deadlines and validation; local play follows the same rules. Implementation classification: complex because timing, authority, multiple clients and recovery cross module boundaries.

## 2026-11-21 host controlled pause

D029: The Product Owner approved a host Pause/Resume control during a match. Pause freezes all outstanding timers at their current remaining duration and suspends gameplay, automatic fallback actions and local bots. Resume continues those durations without resetting them. All players and spectators see the paused state; guests and spectators cannot pause, resume or change the match while paused. The state is synchronized on reconnect and retained in saved checkpoints. Local hot-seat and Bot games offer the equivalent control. Starting or restarting a game initializes a running 45-second clock. Existing host authority, invitation and private-hand boundaries, temporary QA infrastructure and the restriction against an automatic main merge remain in force.

## 2026-11-21 Harbor cooperative revision 3

D030: The Product Owner removed development cards from Co-op and changed the trade-station cost to the Classic development-card cost: one wool, one grain and one ore. New Co-op games contain no development deck, cannot buy or play development cards, and show no card controls. The trade-station junction rule and one-card gift per station per player's own turn remain unchanged. Reducer validation, UI costs and Bot affordability use the same version-aware cost.

D031: In local human-plus-Bot Co-op, the human always occupies the city-start side (seat 1) and the Bot the settlement-plus-two-roads side (seat 0). This assignment is independent of the random first mover and is retained on restart. The human keeps their own private-hand view and controls. Online human seating, hotseat and Classic Bot setup are unchanged.

D032: Rolling seven in Co-op grants each partner two different random resource types, one card of each. The host owns online entropy; local play uses its persisted random stream. Select only stocked types not yet awarded to that player, deduct the bank cards and preserve the roller-first shortage order. If two distinct types cannot be supplied, award only eligible stock. There are no discards, robber movement, theft or station-quota changes. Public reward metadata reveals the new awards only; rendering, duplicate commands and recovery cannot award them again.

Architect implementation classification: complex, because rules, versioned state, recovery, Bot seating and multi-client presentation cross core modules. New games use Harbor rule version 3; archived v1/v2 saves retain their recorded rules until restart. Classic, approved architecture and infrastructure permissions remain unchanged. Publish through the existing game/mvp workflow after validation; no automatic merge into main.

## 2026-11-22 Catch up supplement rule

D033: The Product Owner corrected Classic Catch-up. Let x be the highest public VP. Only the current roller receives a supplement, and only if x is at least 5 and their own public VP is at most x - 3. Award one card for x = 5, 6 or 7, and two for x > 7. On seven, determine discard obligations using hands before the supplement is awarded. Show `<player name> gained supplement` and the actual resource icons after the dice and normal resource-gain presentation. This supersedes D021's fixed trailing-player threshold and reward-count thresholds.

Preserve host-owned random draws from available bank stock, distinct types when two cards are available, the Classic lobby toggle, private hands and public award metadata. Saved awards remain historical facts and are not re-evaluated against later VP. Repeated commands, snapshots, rendering and recovery must not award resources again. The presentation does not reset the 45-second effective-action clock. Harbor Co-op and existing infrastructure are unchanged.

Architect classification: complex because rules, recovery and multi-client presentation cross core modules. Validate boundaries, seven discards, privacy, clocks and visible timing. Publish through game/mvp after validation; no automatic main merge.

## 2026-11-22: Harbor Ship cost reduction amendment

D034: The Product Owner further reduced the optional Classic Harbor Ships cost from D026's 2 lumber + 2 brick + 3 ore to **2 lumber + 2 brick + 2 ore**. This supersedes D026 for cost only. The already-owned port prerequisite, no-road remote placement, settlement-distance spacing, two-ship supply cap, 1 VP, settlement-level production, port trading and the rule that ships cannot anchor or extend roads remain unchanged. The authoritative reducer, Actions affordability, resource display and tests must apply the 2 lumber + 2 brick + 2 ore cost. Harbor Co-op and all other game rules remain unchanged.

## 2026-11-23: Effective action clock duration

D035: The Product Owner increased the effective gameplay action window from 45 to 60 seconds for local and multiplayer games. Starting or restarting a match and completing an effective action grant a full 60-second window to the relevant player. Each simultaneous discard has its own window. Pause, resume, and checkpoint recovery preserve the recorded remaining time.

## 2026-11-24: Twin Capes

D036: The Product Owner selected Twin Capes as the first additional map and approved unlimited ships on this map. It features two productive capes connected by a narrow land bridge, many harbors, no desert, and a pirate that closes the harbor it occupies. The map uses the existing Classic ship cost, placement rules and victory points.

On a seven, resolve ordinary discards before the active player relocates the pirate. Playing a Knight also relocates the pirate. One harbor's trade rate closes at a time, with no theft or loss of tile production.

## 2026-11-24: Twin Capes lakes and Classic robber

D037: The Product Owner approved a 25-land-hex revision of Twin Capes. Remove the outermost land hex on both sides of each of the original five rows. Add a three-hex land corridor at the top and another at the bottom. The existing middle crossing separates two lakes of two adjacent water hexes each.

One desert replaces the proposed extra 6. The 24 productive tiles use the standard 18 number tokens plus 5, 9, 4, 10, 3 and 11. New matches use the ordinary Classic robber, production blocking, discard and theft rules. Harbors stay open and ships remain unlimited. Previously started 29-hex games retain their original board and rules.

After each roll the game log shows the actual resource card count credited to every player, including zero. This applies to desktop and mobile play. Public payout entries disclose counts only.


## 2026 11 27 Unlimited bank resources

D038: The Product Owner approved replacing finite bank supply with unlimited resources after observing eligible dice results without payouts. The previous implementation withheld a resource from every recipient when several players were owed more cards than the bank held; a sole recipient received only the remaining stock. This shortage behavior is removed for all Classic maps and Harbor Co-op.

Ordinary production, setup grants, Catch-up, cooperative seven rewards, bank and port trades, Year of Plenty and archived cooperative resource-granting card effects draw their full rule-defined amounts. Two-card Catch-up and Harbor v3 seven rewards still choose two distinct types. The bank display shows infinity for each resource. Player-hand costs and ownership, trade ratios, development deck supply, robber and discard rules, and the existing 60-second clock and Bot interval remain in force.

The rule applies to subsequent actions in new and recovered matches without an additional toggle. Preserve existing hands and cargo, map and cooperative rule versions, entropy state, pending phases and already-recorded payout metadata; do not award missed historical resources or replay an earlier bonus. This supersedes all earlier finite-bank shortage instructions, including those in archived cooperative rules.

Architect classification: complex because the change spans production, economy, UI, Bots, public projections and checkpoint recovery. Retain the JSON-safe numeric bank fields as a signed transfer ledger anchored at the existing initial value of 19 per resource. Every draw and return remains accounted for, but the ledger never restricts supply and is displayed as infinity. Do not serialize numeric Infinity or replace the rule with a large finite stock. Public ledger deltas continue supporting existing trade notices and aggregate Bot estimates; no individual private hands are exposed.

Acceptance covers exhausted and negative ledgers, multiple simultaneous recipients, city payouts, repeat production beyond 19 cards, setup, bonuses, trades, resource cards, Bot choices, public labels and mobile logs. Verify player affordability, robber blocking, Classic seven discards, JSON round-trip recovery, unchanged prior awards and duplicate-command protection. Publish through the existing game/mvp workflow and verify the deployed revision without merging main.

## 2026 11 29 Independent Classic map selection

D039: The Product Owner approved making Classic map choice independent of player count and local Bot count. The standard 19-hex map supports 2–4 players; the expanded 24-hex map now supports 2–6 players; and Twin Capes supports 2–6 players. The host or local player explicitly selects the map, and Bot count still determines only the total local player count as one human plus the selected deterministic Bots; it never silently changes the selected map. If the standard map is selected with more than four players, the client must show an error and prevent start while retaining the selected map. Map selection and seed persist across restart and recovery. The serialized expanded-5-6 map ID remains for compatibility. Harbor Co-op remains exactly two players on the standard map.

This supersedes only D016's expanded-board minimum-player requirement and D019's automatic map selection by local player count. All other player-count, game, infrastructure, privacy, host-authority, spectator and recovery constraints remain unchanged.

## 2026 11 29 Unlimited ships on ship enabled maps

D040: The Product Owner approved an unlimited ship supply on every ship-enabled Classic map. The standard and expanded maps use unlimited ships when the host enables the Harbor Ships rule; current and archived Twin Capes maps use unlimited ships. For a player, the persistent ship build card remains visible alongside its 2 lumber + 2 brick + 2 ore cost, including when resources are insufficient, it is not the player's turn or legal phase, the game is paused, the player has no prior port, or no legal destination exists; it is disabled with a reason in those states. Spectators have no ship controls. Games with Harbor Ships disabled and Harbor Co-op do not provide ship-build controls.

A player must still own a port and choose a vacant legal port vertex satisfying the existing spacing rule. A ship still provides 1 VP, settlement-level production and port-trade access; no road connection is required, and a ship cannot anchor a road, continue a longest-road traversal or be upgraded to a city. The existing 2 lumber + 2 brick + 2 ore cost and all other placement, production and trade rules remain unchanged. Undo removes the undone ship and restores the paid resources but never restores a finite supply cap.

New matches and old saved matches apply the unlimited supply to future ship actions without migrating hands, the board, checkpoints or serializing Infinity. Existing hands, board versions, checkpoints and other recorded state remain unchanged.

This supersedes D023's two-ship cap and only the ship-cap terms in D025, D026 and D034. D036 and D037's Twin Capes unlimited-ship decisions remain confirmed. All other game, network, privacy, host-authority, spectator and recovery constraints remain unchanged.

## 2026 11 29 Local bot ship strategy

D041: The Product Owner approved upgrading local Classic deterministic Bots to actively consider legal ship-building as ordinary strategy on ship-enabled maps. A Bot may plan and reserve 2 lumber + 2 brick + 2 ore for a valid ship without waiting for settlement supply exhaustion, protect those reserved materials from competing discretionary purchases or trades, and exchange surplus to fill a shortfall. It keeps that reservation while temporarily unaffordable, off turn or paused, re-evaluates its target after board or ownership changes, and drops the plan when its prerequisites fail or no legal target remains. Ship count remains unlimited under D040. This applies to standard and expanded maps with Harbor Ships enabled and current or archived Twin Capes.

Bots remain local-only and deterministic, use the normal game-rule reducer, and do not inspect opponents' hidden resource identities. They use no external AI, model or online service. D041 adds no persistence or protocol changes and changes no game rules or ship costs. Harbor Co-op retains its existing Bot policy. Detailed priorities are implementation heuristics documented in docs/game/GAME_MVP.md.

## 2026 11 29 Lakeheart map

D042: The Product Owner approved Lakeheart (湖心岛) as a new selectable Classic map with layout `lakeheart`, version `lakeheart-v1`, and 2–6 players independent of seated player count. The initial layout has 25 land hexes: an outer 18-hex ring and central seven-hex island separated by 12 water hexes. One outer-ring hex is the only desert and uses the normal Classic robber; all central-island hexes are productive. Sixteen ports serve the map: eight face the outer ocean, four face one lake bank and four face the other lake bank, with the eight lake ports facing distinct water cells. Lakeheart is a forced-ship map with unlimited ships at the existing 2 lumber + 2 brick + 2 ore cost, existing port foothold, no-road placement, settlement-distance spacing, 1 VP and settlement-level production. Existing setup allows all legal vertices, including central-island vertices. There are no discovery rules. Remote hosts select Lakeheart through the existing map controls. Preserve old maps, versions and save compatibility.

## 2026 11 29 Local in game map chooser

D043: The Product Owner approved an in-game Classic map chooser for local play with map preview, seed selection and a randomize control. Opening it pauses the current game without mutating its board, hands, camera or remaining timer. Cancel or Escape restores the prior paused state and its exact remaining timer. Apply validates the chosen map and seed before clearing the old match; invalid input blocks Apply and leaves the prior state intact. A valid Apply starts a new game while preserving players, local Bots, mode and optional preferences. Standard remains 2–4 players; Expanded, Twin Capes and Lakeheart remain 2–6, with no auto-switch by player or Bot count. Harbor Co-op remains exactly two players on the standard map but may reroll its seed. Remote Classic map selection includes Lakeheart through existing host controls. Leaving a forced-ship map restores the destination's manual Harbor Ships setting. Existing maps, versions and saves remain compatible. The chooser adds no online AI, new infrastructure or authority change; existing deterministic local rules, host/room authority and game modes remain unchanged.

## 2026 11 29 In game board stability

D044: The Product Owner requires all ordinary local and remote gameplay updates to preserve the static board. A trade sent, accepted, rejected or withdrawn, a discard, Bot action, construction, robber or pirate movement, development-card action, Undo and any other ordinary state update must not regenerate terrain, number tokens or ports or reset the user's camera. Update only legally changed pieces, markers or selections. An asynchronous Bot response must not clear a human selection that is still legal. Only an explicit map change or new game may replace the board. User-initiated camera or viewport changes follow the existing mechanism. Local map preview and Cancel remain governed by D043. Game rules, host authority and infrastructure remain unchanged.

## 2026 11 29 Expanded Expanded map

D045: The Product Owner approved Expanded Expanded as a new selectable Classic map for two to six players independently of seated player count. Its layout is `expanded-expanded`, its board version is `expanded-expanded-v1`, and its 29 land hexes use columns 3-4-5-5-5-4-3. It extends Expanded with one additional desert for three deserts total and uses the normal robber. Relative to the standard 18-token pool, the approved added token labels are 3, 4, 5, 6, 8, 9, 10 and 11. It has fourteen ports: two 2:1 ports for each resource and four generic 3:1 ports. Harbor Ships remains optional as on Expanded and is unlimited when enabled. Local and host online room creation and the in-game map chooser expose the map. Existing maps, versions and saved games remain unchanged and compatible.

The implementation terrain default preserves Expanded's terrain bag and adds two fields, one hills, one mountains and one desert, yielding five forests, five hills, five pastures, six fields, five mountains and three deserts. This terrain count is an implementation default, not a separate Product Owner quota. The existing host authority, deployment, reducer rules, normal placement and production rules, and no-paid-infrastructure constraints remain unchanged.

## Restored dice tray and staged payout presentation

D046: The Product Owner approved restoring a small raised, opaque circular dice tray/plate directly below the two on-board dice to improve readability. The tray covers all underlying board content within its visual footprint, including number tokens; the dice remain above it. It is a temporary non-interactive visual layer that does not change board geometry or hit targets and is removed before production animations. The actual host-authoritative die values remain visible with the existing polished three-face presentation, red recessed pips on 1/4, blue recessed pips on 2/3/5/6, exactly three impact sounds and the existing camera/map identity. Authoritative payout, resource conservation, privacy boundaries and postproduction Catchup timing are unchanged.

For normal motion, the dice tumble and settle by **800 ms**; the settled dice and tray remain readable through **1800 ms**. At 1800 ms, remove both dice and tray before starting the matching resource-tile reactions and building gain badges. Display exact payout-derived gain badges from **1800 ms through 3600 ms**. Reduced motion skips the tumble and moving gain effects, shows the settled authoritative dice and tray for about **800 ms**, then removes them and shows static resource reactions/gain badges for **1000 ms**. The existing three-impact local sound schedule remains unchanged, subject to the persistent mute toggle and browser audio policy. The sequence applies to the Three.js board and the SVG fallback's equivalent presentation. It is visual-only: repeated renders, reconnects and spectator joins do not replay an old roll or grant resources, and all temporary presentation materials are disposed after completion.

For validation, both renderers expose read-only presentation diagnostics: phase (`dice` or `gains`), `trayVisible` and elapsed time. D046 supersedes the historical no-tray presentation and earlier overlapping payout timing recorded in the Three.js board notes. Earlier dice-value, pip-color, three-face, sound, camera-stability, authoritative-payout and fallback decisions remain in force unless this staged presentation explicitly changes their timing.

## 2026-12-03 Beijing: Independent local-game RNG seed

D047: The Product Owner approved an independent unsigned 32-bit gameplay-randomness seed for each new local game, local restart and explicit local map change. The local client derives it by XORing the current `Date.now()` value's low and high 32-bit words with fresh `crypto.getRandomValues` entropy, then passes it to core `createGame` as the optional `randomSeed`. The public map seed remains the sole seed for deterministic terrain and layout generation in production local starts; it does not seed the gameplay stream when a per-game random seed is supplied.

Core keeps the stateful Mulberry32 stream in `GameState.randomState`. The per-game stream initializes the development-deck shuffle and starting seat, then evolves and persists for dice and other local random outcomes. `createGame` remains deterministic and backward-compatible when `randomSeed` is omitted, so existing tests and explicit deterministic callers retain map-seed fallback. A finite 32-bit seed cannot guarantee uniqueness, and normal consecutive identical dice results remain allowed. Reducers do not call the clock or reseed during ordinary actions: no reseeding occurs on roll, render, trade, discard, reconnect, Undo or other routine updates. Online host-authoritative `crypto.getRandomValues` entropy remains unchanged.

## 2026-12-11: Complete restart configuration

D048: The Product Owner approved selecting all applicable new-game settings when restarting. Local Restart and Change Map use one draft dialog for mode, map, seed, player count, local Bot count and optional rules. Current selections are the initial defaults. Cancel or Escape preserves the current match and the exact remaining clock, including its prior paused state; invalid settings cannot replace it. Explicit Start new game applies the validated draft through the existing local-room initialization and fresh gameplay RNG seed. This extends D043's configuration scope while retaining its preview, cancel, board and camera guarantees. Mode and player-count restrictions remain unchanged.

Online Restart and Change Map use the existing host-only return-to-setup flow in the same room. An ongoing match requires confirmation before ending. Room invitation and participant identities are retained, all players must ready again, and only the host can edit the next match's settings or start. Invalid capacity reductions are rejected without removing players. This changes the user-facing restart flow, with no new network protocol, infrastructure, save format, game rule or private-information exposure. Architect classification: complex; implementation follows the approved gpt-6.1-terra/high route. Publication remains through game/mvp without merging main.

## 2026-12-11: Public development stock and card-use help

D049: The Product Owner approved a public remaining-stock breakdown for Knight, Road Building, Year of Plenty, Monopoly and Victory Point cards. The host derives the five aggregate quantities from the remaining deck and shares them with players and spectators. The right-side display follows Pieces left and includes zero-stock types. Local play derives the same quantities directly; recovered host state derives them again. A legacy snapshot without the breakdown must show unavailable values rather than reconstructing or inventing them. Deck order and per-player card-face lists are not included in the new public data. This deliberately makes aggregate stock information public while leaving purchase, card-play, scoring and supply rules unchanged.

The per-type stock disclosure in D049 is superseded by D052. Its panel position and card-use help remain in force.

The lower-left ledger retains only Log and How to play; cooperative order controls remain. Desktop development-card surfaces expose their uses through hover and keyboard focus, with wording based on the actual card effects and mode. Mobile remains compact. Architect classification: complex, reflecting authoritative projection and multiplayer UI integration, implemented through gpt-6.1-terra/high. Existing room authority, transport, save formats, deployment permissions and the restriction against merging main remain in force.

## 2026-12-11: Optional Richman cards

D050: The Product Owner supplied and approved a fun-focused optional Classic deck of 25: twelve Knights; two each Road Building, Year of Plenty and Victory Point; one each Monopoly, Equalize Rich, Equalize Poor, Swap Terrain, Earthquake, Hibernate and Controlled Roll. This replaces prior brainstorming and approximate-three-resource proposals only for this chosen variant. The original deck remains available when the option is off. Purchase cost, purchased-turn cooldown and one action development card per own turn remain; only Controlled Roll has an exclusive pre-roll timing restriction.

Both equalizers are legal when the caster's resource hand is at most four cards below the maximum. Freeze the maximum/minimum before resolution. Equalize Rich randomly fills all hands to the maximum; Equalize Poor randomly discards all hands to the minimum. The Product Owner explicitly confirmed random resource grants and random discards. Swap Terrain permanently exchanges two productive hexes' resource kinds without moving numbers, geometry, ports, robber or pieces. This authorizes a local terrain update under D044 without wholesale board/camera regeneration. Earthquake removes boundary roads from one land hex, returns each road piece, independently grants its owner one random lumber or brick per road, and recomputes Longest Road.

Hibernate prevents the target's next pre-roll card play and optional turn actions, but retains their roll, production, Catch-up and mandatory seven handling. The Product Owner confirmed normal discards, followed by robber placement by the Hibernate caster and an automatic random eligible victim/resource; the sleeping roller receives the stolen resource. Then finish that turn exactly once. Controlled Roll records the next own roll total from 2, 3, 4, 5, 9, 10, 11 or 12 and uses ordinary dice/payout processing once. Targeting, entropy, pending state, active-actor delegation, privacy and recovery remain host-authoritative.

The new Classic-only switch accompanies Ships and Catch-up in local start/restart and online setup. Public stock/help reflect the eleven active card types. Mobile stays compact. Detailed specification: docs/game/RICHMAN_CARDS.md. Architect classification: complex; assigned engineering route gpt-6.1-terra/high. Publish validated changes through game/mvp; no main merge or new infrastructure.

## 2026-12-11: Ninety-second initial house placement

D051: The Product Owner increased initial house-placement thinking time to 90 seconds. Both setup-settlement and setup-city receive 90-second windows in local and multiplayer play. Setup-road and normal gameplay remain at 60 seconds. Effective-action resets, authoritative deadlines, public display, pause/resume, checkpoint recovery and timeout fallback respect the phase-specific window. Architect classification: complex because timing and synchronized recovery span core modules; engineering route gpt-6.1-terra/high.

## 2026-12-12: Development-card draw privacy

D052: The Product Owner identified that observing per-type remaining counts reveals purchased development cards. Supersede that portion of D049: show only the total remaining deck count, with a static catalogue of the current mode's enabled card types for effect lookup. Keep all five ordinary Classic types or eleven Richman types visible irrespective of the remaining deck composition. Do not publish per-type counts, depleted indicators or conditional type ordering/visibility. Remove developmentStock from player and spectator public projections; use the existing deckCount and ignore any legacy breakdown fields. The current player's private inventory continues to show their own cards. Host-only authority and recovery retain the actual deck under the existing access boundary. Purchase, play, scoring, supply, mode and mobile-layout rules remain unchanged. Architect classification: complex because the correction spans public information, multiplayer projection and UI; engineering route gpt-6.1-terra/high.

## 2026-12-12: Preserve unchanged interface elements

D053: The Product Owner requested fixing the apparent full-page refresh on dice rolls and other actions, including icons that need no refresh. Reuse unchanged interface nodes and artwork during routine renders, and update only changed values, content and action availability. Preserve the existing static board/camera guarantee, applicable focus, input selection, scroll and accessible help. Reused buttons must execute current valid actions rather than retain stale game-state closures. Real browser verification should cover a roll and subsequent action, resource/count updates, private development inventory, public reference, pause and ordinary repeated renders. Explicit new-game or mode changes may replace affected content. Architect classification: complex because the root cause and cross-panel rendering/event lifecycle require investigation; engineering route gpt-6.1-terra/high. Existing game/mvp publication permission applies, without a main merge or new infrastructure.

## 2026-12-12: Slightly stronger blue for 5 and 9

D054: The Product Owner requested a modest increase in the saturation of the 5/9 blue. Use `#41799e` for their numerals and probability pips in SVG, Three.js and applicable map previews, with coordinated SVG borders `#6a9db6` and `#a5c5d1`. Keep the existing soft treatment, red 6/8 distinction, other numeral/dice/player colors and responsive layout. This is a localized presentation adjustment; Architect classification: simple, engineering route gpt-5.6-luna/high.

## 2026-12-12: Chinese development-card explanations

D055: The Product Owner requested development-card explanations in Chinese. Translate the shared effect, condition and use-timing text for every available card and applicable archived-mode variant. The right-side reference, private inventory and play-control help use that shared text. Preserve the actual card rules, card identifiers, quantities, art, compact mobile presentation and existing card-name labels. Architect classification: simple, engineering route gpt-5.6-luna/high.

## 2026-12-12: Announce the Hibernate target

D056: The Product Owner requested that playing Hibernate publicly identify who is hibernating. Use the existing activity line, Log and central card announcement with the Chinese message "<caster> 使用了冬眠卡：<target> 将在下一回合冬眠。" Resolve both names from public player IDs and retain the Hibernate illustration. Derive the successful play and its changed target from the already-public playedCards and sleepMarks; initial synchronization, repeated snapshots and expired marks must not invent or replay a use. Local and projected player/spectator views share the presentation helper. The change is limited to presentation, with no new public information, network protocol, game-rule or infrastructure change. Architect classification: simple, engineering route gpt-5.6-luna/high. Existing game/mvp publication permission applies.

## 2026-12-18: Fixed deck composition beside card names and shorter help

D057: The Product Owner requested that each development-card type in the right-side reference show its total original quantity beside its name. Clarify D052's display constraint: per-type remaining counts remain prohibited, while the initial full-deck composition is static public rule information and is now displayed. Ordinary Classic shows Knight 14, Road Building 2, Year of Plenty 2, Monopoly 2 and Victory Point 5. Richman shows Knight 12; Road Building, Year of Plenty and Victory Point 2 each; and Monopoly, Equalize Rich, Equalize Poor, Swap Terrain, Earthquake, Hibernate and Controlled Roll 1 each. Both total 25. Compute the reference only from the selected mode; draws, plays and an empty deck cannot change its counts, order, visibility or styling. The live total remaining heading continues to update. No public projection, card rule or private-information boundary changes.

The shared Chinese descriptions omit the repeated newly-bought-card cooldown and one-action-card-per-turn sentences, including the combined Controlled Roll wording. Preserve card effects, conditions, distinctive timing and all actual gameplay validation. Keep the right column compact, the existing mobile presentation and stable rendering during actions. Architect classification: simple, engineering route gpt-5.6-luna/high. Existing game/mvp publication permission applies. Wool and wheat replacement illustrations are a separate visual proposal awaiting the Product Owner's selection; this decision does not select or replace those assets.

## 2026-12-19: Selected wool and wheat illustrations

D058: The Product Owner selected W3 (a fleece roll wrapped in a tan band) and G2 (two crossed wheat ears) from the original comparison sheet. Replace the corresponding transparent resource illustrations and align compact resource glyphs with these motifs while retaining mobile geometry, labels, live counts and image-load fallbacks. Create matching original development-card faces for the newly approved Upgrade and Missile cards. Production prompts and asset provenance remain in the repository's art documentation. This is an approved presentation change with no resource-rule change.

## 2026-12-19: Replace Hibernate with Upgrade and Missile

D059: Supersede the new-game composition in D050 and its corresponding D057 reference counts. The Product Owner removed Hibernate, added one Upgrade and one Missile, and explicitly removed one Knight to retain 25 total cards. Richman v2 contains eleven Knights; two each of Road Building, Year of Plenty and Victory Point; and one each of Monopoly, Equalize Rich, Equalize Poor, Swap Terrain, Earthquake, Controlled Roll, Upgrade and Missile. Ordinary Classic remains unchanged.

Upgrade spends one grain and one ore plus the card to turn one owned settlement into a city, subject to ordinary city-piece availability. Missile targets any city, keeps its owner, changes it into a settlement, and immediately grants its owner one grain and two ore. The Product Owner explicitly confirmed that Missile still works with zero settlement supply and may leave more than five settlements on the board. Available settlement supply is clamped to zero until the count falls below five; later card or ordinary city upgrades recalculate it correctly. Normal development-card cooldown, one-card-per-turn and timing rules remain.

Preserve archived v1 decks, owned cards, shuffle order and pending Hibernate behavior under their recorded version; a missing version means v1. New games and restarts use v2. Do not silently replace private cards or migrate old decks. Validate card/version/effect compatibility for recovery. Architect classification: complex because rules, private/public state, command validation, recovery and bots are affected; engineering route gpt-6.1-terra/high.

## 2026-12-19: Visible desktop card effects

D060: The Product Owner requested clear card-use feedback on desktop. Every played card receives a shared notice, with Monopoly showing the selected resource's icon/name. Swap Terrain flashes both selected hexes twice and arcs their resource terrain visuals to each other's location. Earthquake flashes its selected hex twice, then cracks and slowly fades all removed boundary roads. Upgrade flashes its selected settlement twice and transforms it into a city. Missile falls from directly above its city target, explodes, and clears smoke to reveal the settlement. The 3D and SVG fallback paths both support the sequences; number tokens and unrelated board objects remain in place, and the camera is not reset. Mobile remains compact, with a short reduced-motion equivalent where applicable.

Use a host-produced, public-only card-effect event and each transition's before/after view. Gameplay commits once; animations never issue commands, replay resource rewards or refresh clocks. Queue consecutive effects through their own preceding/resulting views and reconcile to the latest state afterward. Initial and reconnect baseline snapshots, repeats, Undo and cleared historical effects do not create a fresh animation. Cancel and clean temporary visuals on resets, renderer/context changes and hidden pages. No new service, private-hand disclosure, paid infrastructure or main-branch merge is introduced. Architect classification: complex; engineering route gpt-6.1-terra/high. Existing game/mvp publication permission applies.

## 2026-12-19: Separate map symbols from resource illustrations

D061: The Product Owner restored the pre-D058 map symbols for wool and grain and selected W1 loose fleece for the wool illustration. Keep G2 crossed wheat ears in the hand and other off-board controls. Board previews, terrain, port signs and on-board gain badges use the original fleece outline and single upright wheat stalk from revision 089fd69. This supersedes the resource artwork portion of D058. The change affects presentation only. Architect classification: simple.

## 2026-12-19: Exchange artwork and Invention

D062: The desktop Bank / port trades panel uses the hand illustrations for both the resource paid and the one received. The two Invention pickers and the shared Monopoly picker also use those illustrations, including G2 wheat. Retain the rate, direction, availability, compact mobile symbols and D061 map artwork. Use Invention as the displayed card name in all decks, actions and announcements. It still grants any two resources, including two of the same type. This presentation update supersedes earlier display names. Architect classification: simple.

## 2026-12-19: Restore the original wheat icons everywhere

D063: The Product Owner restored the pre-D058 wheat artwork in all views, including Trade. Use the original tied golden sheaf from revision 089fd69 for illustrated resources and the original upright stalk for line icons. This supersedes the G2 selections in D058, D061 and D062. W1 wool, layouts, exchange rates and game rules are unchanged. Architect classification: simple.

## 2026-12-19: G2 illustrations and line icons in bank exchanges

D064: The Product Owner clarified D063. Replace the tied wheat sheaf with the G2 illustration wherever it appears. Keep the existing upright wheat line symbol and all other resource symbols. Both sides of Bank / port trades use the original line icons for all five resources, superseding the illustrated exchange buttons in D062. This change preserves W1 fleece, layout, rates and gameplay. Architect classification: simple.

## 2026-12-20: Card notice before board animation

D065: The Product Owner requested that each card notice finish before its board effect starts. The desktop presentation holds the previous board during the notice and fade, starts the effect after removal, and finishes that effect before showing the next queued notice. This amends D060. Preserve rule timing, mobile layout, reduced motion and cancellation on reset, renderer changes and reconnect baselines. Architect classification: complex.

## 2026-12-27: Player-count-aware random map selection

D066: The Product Owner approved background screening for Classic random maps, explicitly including variable player counts. Simulate the two-pass snake for the actual seats and screen resources, compatible opening locations, port access and nearby expansion. Precompute up to five seeds with the current settings. Keep rolls, cards, starting seat, saved maps and the network protocol unchanged. See docs/game/MAP_BALANCE.md for the initial tuning and limitations. Architect classification: complex.

## 2026-12-27 — Gem combinations in Richman

D067. The Product Owner selected deck option two, a 25-card version 3 with ten Knights and three Gems in place of the two Victory Points and one Knight. Follow the seven combinations in 01_product_scope and docs/game/RICHMAN_CARDS.md. The owner confirmed standalone resource exchange, one regular theft after the Knight monopoly, and coastal Earthquake targets with shared edges counted once. Ordinary Missile compensation becomes one grain and one ore. Preserve archived match rules, hidden card identities, single-play timing and D065 notice ordering. Architect classification is complex.

## 2026-12-31 — Richman deck and opening Gem

D068. The Product Owner selected option A with three Knights redistributed to Road Building, Invention and Swap Terrain, one to each. The v4 purchase deck contains seven Knights, three Gems, three Road Building, three Invention, one Monopoly, two Swap Terrain, three Earthquake and three Missile. Each player receives an extra Gem usable before their first roll. No initial delay, discount, draw choice or additional nuclear targeting restriction applies. Retain prior deck rules for recovered games. Architect classification is complex because this spans creation, shared state, UI and recovery.
