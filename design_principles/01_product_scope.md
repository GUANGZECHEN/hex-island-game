# Product scope

## Approved MVP scope

- A browser-based game supporting desktop and mobile.
- Remote multiplayer for 2–6 players. In Classic, the host explicitly selects the standard 19-hex map for 2–4 players, the expanded 24-hex map for 2–6 players, Expanded Expanded 29-hex map for 2–6 players, Twin Capes for 2–6 players, or Lakeheart (湖心岛) for 2–6 players; Expanded Expanded uses layout `expanded-expanded` and version `expanded-expanded-v1`, Lakeheart uses layout `lakeheart` and version `lakeheart-v1`, and map choice is independent of the seated player count.
- Private rooms using invitation links or room codes.
- After a multiplayer game starts, a valid room invitation may join as a live spectator with public-only game information and no gameplay controls.
- Classic base-game Catan-inspired mechanics: a hexagonal map, dice, resource production, construction, trading, development cards, the robber, and victory conditions.
- No account registration required.
- No ranking system. Remote multiplayer has no AI opponents; local play may optionally use one to five deterministic test bots, with Player 1 as the only human viewer. Bot count determines total local player count as one human plus the selected bots, but never silently changes the selected map. Local Classic Bots on ship-enabled maps also actively consider legal ship-building as ordinary strategy without waiting for settlement supply exhaustion: they can reserve two lumber, two brick and two ore, protect those materials from competing discretionary purchases or trades, exchange surplus to fill a shortfall, and keep the reservation while temporarily unaffordable, off turn or paused. They re-evaluate the target after board or ownership changes and drop the plan when its prerequisites fail or no legal target remains. This applies to standard, expanded and Expanded Expanded maps with Harbor Ships enabled and current or archived Twin Capes under D040's unlimited supply. Detailed priorities are implementation heuristics documented in docs/game/GAME_MVP.md. In two-player Harbor Co-op, the human occupies the city-start seat and the single teammate Bot occupies the settlement-and-roads seat; its existing Bot policy remains unchanged.
- Prefer free or low-cost deployment.
- Use original project branding and visual assets.

Detailed rules and implementation choices require the appropriate approved specifications; this scope does not settle them.

## Private-room access

The game website may be publicly accessible. Joining or spectating a private game room requires a valid invitation or capability; possession of the website URL alone does not grant access to a private room. Before game start, invitations may claim an available player seat up to the selected map's capacity: four seats on the standard map or six seats on the expanded, Twin Capes or Lakeheart map. After game start, new invite holders join as spectators unless they present an existing player seat capability.

## Harbor-order cooperative mode (2026-11-15)

The Product Owner approved adding a distinct two-player harbor-order mode while retaining Classic. It supports two humans online, two humans on one device (or one person controlling both seats), and one human with one deterministic local teammate bot. The standard board has exactly two player seats in this mode; invited extras may spectate. Existing host-authoritative transport, private hands, recovery, no-paid-services and automatic-publication-without-main-merge constraints remain unchanged.

Orders, shipping routes and a shared victory/defeat replace individual victory as the cooperative objective. Detailed first-play balance values and explicit adaptations to cards and the robber are recorded in docs/harbor-coop.md. Numerical defaults remain subject to playtest tuning. No remote AI seats, lighthouse campaign or new infrastructure are included.

## Harbor cooperative revision 2 (2026-11-16)

Approved: owned-road/owned-building support only for new roads (including Road Building); settlement-cost trade stations at two-player road junctions; one resource gift per station per player turn; two asymmetric starting placements (Player 1: settlement plus two roads; Player 2: city only); and ten successful deliveries from twelve scheduled orders. The first order appears during setup with two resource types and a seven-round deadline. Further orders arrive every three rounds, increase in size and shorten in deadline. See docs/harbor-coop.md for tuning values and compatibility. Existing v1 saves keep their rules until restart; Classic and infrastructure permissions are unchanged.

## Harbor shipping and seven amendment (2026-11-16)

Approved for Harbor v2: Load may use only the loading player's own roads from their own settlement/city. Trade stations transfer cards, not road access. Rolling seven awards each partner one random resource from the unlimited bank and immediately resumes normal actions, with no discards, robber movement or theft. Knight's existing behavior, Classic, archived v1 campaigns and infrastructure constraints are unchanged.


## Optional Classic rule toggles (approved 2026-11-18)

The Product Owner approved two independent, host-selected **Classic** rule switches shown to all lobby participants before readiness/start. They default off, are part of authoritative game state and recovery, and are retained for same-room restarts. Existing Harbor Co-op mechanics are preserved unchanged; these two variants are disabled for Harbor Co-op. All gameplay and bot actions use the same host-authoritative reducer and public rule projection.

**Catch-up resources:** Let x be the highest publicly visible VP. After the current player's own roll, award one random bank resource if x is 5, 6 or 7 and the roller has at most x - 3 VP; award two when x is greater than 7, using the same eligibility gap. There is no award below x = 5. When awarding two cards, choose two different resource types. On seven, determine every player's discard obligation from their hand before granting the supplement. The host owns the draws, records each bank transfer and records the actual award as public per-roll metadata. After dice and normal production gains finish displaying, announce `<player name> gained supplement` with the actual resource icons and quantities. Presentation, repeated snapshots and recovery cannot grant cards again or refresh a clock. Hidden development VP do not count toward the public threshold. The optional Classic-only toggle and Harbor Co-op rules are unchanged.

**Harbor ships:** The standard and expanded Classic maps use an unlimited ship supply when the host enables the Harbor Ships rule, and current and archived Twin Capes maps use an unlimited ship supply. For a player, the persistent ship build card remains visible alongside its two lumber, two brick and two ore cost, including when resources are insufficient, it is not the player's turn or legal phase, the game is paused, the player has no prior port, or no legal destination exists; it is disabled with a reason in those states. Spectators have no ship controls. Games with Harbor Ships disabled and Harbor Co-op do not provide ship-build controls. A player who already owns a port may pay the cost to add a ship to any vacant port vertex that satisfies the settlement-distance constraint. **No road connection is required**, allowing remote harbor construction independently of the player's roads. A ship occupies that vertex and blocks construction at adjacent vertices; it provides one victory point, one (settlement-level) resource per active neighboring resource tile, and access to that port's trade ratio. A ship can never be upgraded to a city, anchor a road, or continue a longest-road traversal. Port ownership, legal vacant vertices, spacing, cost, victory point, production and port-trade rules remain unchanged. A valid Undo removes the undone ship and restores the paid resources but never restores a finite supply cap. Future ship actions in old saves use the unlimited supply without migrating hands, boards or checkpoints or serializing Infinity. This rule adds no new network service or game mode.

## Effective action clock and host pause (2026-11-21)

All local and multiplayer game turns use a 60-second window for completing an effective gameplay action. Successful construction, phase progress, card use, resource delivery and completed trades refresh the relevant timed player's window. Clicking, camera movement, editing controls, proposing/cancelling/rejecting a trade, Undo and rejected commands do not refresh it. When another player accepts the active player's trade and the exchange succeeds, the active player's clock refreshes. The top-right board timer is visible to all connected participants and spectators. Each outstanding simultaneous discard has its own independent clock; timeout choices keep private hands private.

The room host may pause and resume an ongoing match. Pausing freezes every outstanding clock at its remaining duration, blocks gameplay commands and automatic timeout actions, and is visible to all clients. Resume continues the remaining duration without granting a fresh window. Reconnection and saved-game recovery retain an explicitly paused match. Local hot-seat and Bot games offer the same pause control and suspend bot actions. The existing host authority, legal timeout fallback commands, private-hand boundaries and deployment infrastructure continue unchanged.

## Harbor cooperative revision 3 (2026-11-21)

Approved: remove development cards from Co-op; change the trade-station construction cost to one wool, one grain and one ore; assign the human to the city-start side in local human-plus-Bot Co-op; and grant both players two different randomly selected resource types, one card each, on seven. The unlimited bank supplies two different types to each partner; draws retain their existing roller-first order. Seven still causes no discards, robber movement or theft. Trade-station junction and one-card-per-own-turn allowances, owner-only shipping, asymmetric setup and the twelve-order campaign remain unchanged.

New Co-op games use rule version 3. Saved v1/v2 games retain their recorded campaign rules until restart; the unlimited-bank amendment applies immediately to subsequent actions on the updated client. Classic development cards, local Classic Bot counts, online human seating, private hands, host authority and existing deployment permissions are unchanged. See docs/harbor-coop.md for current rules and archived versions.

## Twin Capes

Twin Capes is a selectable Classic map for two to six players. Its 25 land hexes surround two lakes of two water hexes each. The capes retain their middle crossing. Three consecutive land hexes connect the north ends and three connect the south ends. One land hex is a desert. The other 24 are productive and use the 18 standard number tokens plus 5, 9, 4, 10, 3 and 11.

The normal Classic robber starts on the desert. A seven requires the usual discards followed by a robber move. Playing a Knight also moves the robber. The occupied tile produces no resources, and the active player steals one random resource from an eligible opponent adjacent to the destination under the ordinary Classic rules. Harbors retain their trading rates.

Sixteen harbors serve the map. Each player has unlimited ships. A ship requires an existing port foothold, a legal port destination and two lumber, two brick and two ore. Each ship earns one public victory point. Games already in progress on the original 29-hex Twin Capes retain their recorded map and blockade-only pirate rules.


## Lakeheart

Lakeheart (湖心岛) is a selectable Classic map with layout `lakeheart` and version `lakeheart-v1`, supporting two to six players independently of seated player count. It has 25 land hexes: an outer 18-hex ring and a central seven-hex island separated by 12 water hexes. One outer-ring hex is a desert with the normal Classic robber; all seven central-island hexes are productive. Sixteen ports serve the map: eight face the outer ocean, four face one lake bank and four face the other lake bank. The eight lake ports face distinct water cells. Lakeheart is a forced-ship map with unlimited ships; each ship costs two lumber, two brick and two ore and keeps the existing port foothold, no-road placement, settlement-distance spacing, one-victory-point and settlement-level production rules. Existing setup accepts every legal vertex, including central-island vertices, and has no discovery rules. Map, version and saved-game compatibility are preserved.

## Expanded Expanded

Expanded Expanded is a selectable Classic map for two to six players independently of seated player count, with layout `expanded-expanded` and version `expanded-expanded-v1`. It extends Expanded by one column for 29 land hexes in columns 3-4-5-5-5-4-3. It has three deserts in total and uses the normal Classic robber. Relative to the standard 18-token pool, the approved added token labels are 3, 4, 5, 6, 8, 9, 10 and 11. Fourteen ports are available: two 2:1 ports for each resource and four generic 3:1 ports. Harbor Ships remains an optional rule as on Expanded; when enabled, ship supply is unlimited and the existing 2 lumber, 2 brick and 2 ore cost and placement rules apply.

The implementation terrain default preserves Expanded's terrain bag and adds two fields, one hills, one mountains and one desert, yielding five forests, five hills, five pastures, six fields, five mountains and three deserts. This is an implementation default, not a separate Product Owner terrain quota. Local room creation, remote host room creation and the in-game map chooser expose Expanded Expanded. Existing maps, versions and saved games remain unchanged and compatible, and the current deployment and authority model is reused.


## Local map chooser

Local games provide an in-game Classic map chooser with a map preview, seed selection and a randomize control. Opening it pauses the current game without mutating its board, hands, camera or remaining timer. Cancel or Escape restores the prior paused state and its exact remaining timer. Apply explicitly validates the chosen map and seed before clearing the old match; invalid input blocks Apply and leaves the prior state intact. A valid Apply starts a new game while preserving the existing players, local Bots, mode and optional preferences. Standard remains 2–4 players; Expanded, Expanded Expanded, Twin Capes and Lakeheart support 2–6, and no player or Bot count auto-switches the selected map. Harbor Co-op remains exactly two players on the standard map but may reroll its seed. Remote Classic map selection also includes Lakeheart through the existing host controls. Leaving a forced-ship map restores the destination map's manual Harbor Ships setting. Existing maps, board versions and saved-game compatibility remain preserved. The chooser adds no online AI, new infrastructure or authority change.


## In game board stability

During ordinary local or remote gameplay, a trade sent, accepted, rejected or withdrawn, a discard, Bot action, construction, robber or pirate movement, development-card action, Undo and any other ordinary state update must not regenerate terrain, number tokens or ports or reset the user's camera. Reuse the static board and update only legally changed pieces, markers or selections. An asynchronous Bot response must not clear a human selection that is still legal. Only an explicit map change or new game replaces the board. User-initiated camera or viewport changes follow the existing mechanism. Local map preview and Cancel remain governed by D043. Game rules, host authority and infrastructure remain unchanged.


## Unlimited bank resources 2026 11 27

The Product Owner approved unlimited bank resources for every Classic map and Harbor Co-op. Every eligible settlement or ship receives one card per producing adjacent hex, and a city receives two. Bank availability cannot cancel or reduce production, starting resources, Catch-up, cooperative seven awards, bank or port trades, or resource-granting development cards.

The bank panel shows infinity for all five resources. Players must still own the resources they spend or exchange. Trade rates, development-card supply, robber blocking, Classic discards, Catch-up eligibility, distinct reward types and other mode-specific rules remain in force.

The amendment also applies to future actions in recovered older matches. Existing hands, cargo, board versions, random state and recorded rewards are preserved. Previously missed payouts are not replayed. Bank transfers remain a serializable accounting ledger; its values may be negative and never represent an availability limit.

## Complete restart settings (2026-12-11)

The Product Owner approved making restart a complete new-game configuration flow. Local Restart and Change Map open the same draft settings dialog with the current selections, allowing mode, map, seed, player count, local Bot count and applicable optional rules to be changed. Cancel or Escape retains the current match, board, camera and exact remaining action-clock time, including an already-paused state. Only a valid explicit Start new game replaces the match. The existing two-player standard-board Harbor Co-op constraints, Classic map capacities, forced-ship maps and local-only Bot rules remain in force.

Online Restart and Change Map return the host and participants to setup in the existing room after confirmation when a match is ongoing. Room identity, invitation and player identities remain intact. Only the host changes mode, map, seed and optional rules; every seated player must ready again before the host starts. A smaller map or two-player mode cannot silently remove seated players. No new rule, service, transport, persistence format or authority boundary is introduced.

## Development-card total and reference (amended 2026-12-19)

The right-hand command column places Development cards left after Pieces left and before Actions. Following the Product Owner's privacy correction, its heading displays only the total number of unpurchased cards remaining in the authoritative deck. A static reference lists the card types enabled by the current mode and recorded deck version: five for ordinary Classic, twelve for Richman v2, and eleven for archived Richman v1. Following the 2026-12-18 clarification, each type name also shows that type's fixed initial total in the selected mode's full deck. These original deck-composition counts depend only on the mode and version and never change when cards are bought, played or exhausted. The reference does not show per-type remaining quantities, depleted states or availability, and never removes, dims or reorders a type when a card is purchased. Players and spectators receive only the existing public deckCount; the per-type developmentStock breakdown remains absent from public projections. Legacy breakdown fields are ignored. Deck order and other players' private card faces remain private. Game modes without development cards omit the display.

The lower-left information area retains Log and How to play, without duplicate bank and player-score summaries. Required cooperative order controls remain available. On desktop, development-card inventory, reference and play controls offer an accessible hover/focus description in Chinese of the corresponding card's existing effect, conditions and applicable timing. The descriptions omit the repeated purchase-turn cooldown and one-action-card-per-turn boilerplate, including its Controlled Roll wording, while retaining card-specific timing such as Controlled Roll being usable only before the caster's roll. The actual cooldown and per-turn rules remain in force. Mobile uses compact vector icons and the total deck count without large card art or persistent tooltip panels. The current player's own inventory retains its private card faces and quantities. Card costs, effects, supply and purchase/play rules are unchanged.

## Optional Richman development deck (amended 2026-12-19)

The Product Owner approved a separate opt-in Classic rule, independent of Harbor Ships and Catch-up. New matches use Richman deck version 2 with exactly 25 cards: eleven Knights; two each of Road Building, Invention and Victory Point; and one each of Monopoly, Equalize Rich, Equalize Poor, Swap Terrain, Earthquake, Controlled Roll, Upgrade and Missile. Hibernate is removed from the new deck. Existing card purchase price, purchase-turn cooldown and one-action-card-per-turn limit remain. Ordinary action cards retain pre-roll or action-phase timing; Controlled Roll is pre-roll only.

Both equalization cards require the caster's resource-hand count to be within four of the current maximum. Freeze counts before resolution: Equalize Rich randomly fills every resource hand to that maximum; Equalize Poor randomly discards every resource hand to the minimum. Swap Terrain permanently exchanges two productive hexes' resource kinds while preserving their numbers, geometry and pieces. Earthquake destroys every road on one chosen land hex's boundary, returns road pieces, grants each owner one random lumber or brick per removed road, and recalculates Longest Road.

Upgrade consumes one grain and one ore in addition to its development card, and changes one owned settlement into a city using an available city piece. Missile changes any selected city into its owner's settlement and immediately grants that owner one grain and two ore from the unlimited bank. Missile may target a city even when its owner has no settlement pieces available: the resulting settlement count may temporarily exceed five. Remaining settlement supply stays at zero until the on-board count drops below five; subsequent Upgrade and ordinary city construction recalculate supply without inventing extra pieces. Ownership, ports and roads are retained; city/settlement victory points and production follow the resulting building kind. Controlled Roll selects the upcoming normal total from 2, 3, 4, 5, 9, 10, 11 or 12. Effects remain host-authoritative and survive normal recovery.

Archived Richman games without a deck-version field retain version 1, their twelve Knights, Hibernate, original deck order and owned cards. Existing Hibernate effects and target announcements can finish under their recorded rules. The updated client does not replace cards inside an existing private hand or reshuffle a recovered deck. Restart creates the current version. Version-incompatible cards, pending effects and metadata are rejected at recovery and public projection validation boundaries.

The toggle is included in local start, full restart, online setup and public rule displays; Co-op does not enable it. The public total and desktop card reference include the enabled card types for that deck version without revealing their remaining quantities; mobile remains compact. Card-authorized terrain replacement is an explicit local change extending D044, without board regeneration or camera reset. Detailed accepted semantics and verification scope are in docs/game/RICHMAN_CARDS.md.

## Desktop development-card effects and selected resource art (2026-12-19)

The hand, costs and both sides of desktop bank and port exchanges use the same five resource illustrations, including W1, a loose mound of ivory fleece, and G2, two crossed golden wheat ears. On the map, keep the original fleece outline and upright wheat stalk for tiles, ports and on-board resource gains. Map previews use the same symbols. Upgrade and Missile receive original card illustrations consistent with the existing coastal tabletop style.

Every successful played development card has a clear shared card notice. Monopoly identifies its selected resource by name and icon. On desktop, Swap Terrain flashes its two targets twice and then flies the resource terrain visuals along arcs into each other's positions; number tokens, buildings, roads, ports and robber positions stay fixed. Earthquake flashes its selected hex twice, then splits and slowly fades each removed boundary road. Upgrade flashes the selected settlement twice, then transforms it into a city. Missile falls directly above the selected city, produces an impact explosion and dispersing smoke, and reveals the resulting settlement. Both 3D and SVG compatibility renderers present the sequence. Mobile remains compact and reduced-motion users receive a brief target indication.

Rules resolve exactly once before presentation. Animation queues retain each action's preceding and resulting board view; they cannot change resource grants, randomness, clocks or authoritative state. Initial synchronization, duplicate snapshots, reconnect baselines and Undo do not replay stale effects. Reset, renderer changes, context loss and hidden-page transitions clean up temporary visuals. Unrelated static terrain, board geometry and camera views remain stable. Public effect metadata contains only the played card, actor, public targets and the explicitly revealed Monopoly resource, never private hands or deck composition.

## Initial building-placement clock (2026-12-11)

The Product Owner increased initial house-placement thinking time to 90 seconds. Apply this to setup-settlement and setup-city phases in local and online games. Initial setup roads and ordinary effective-action windows remain 60 seconds. Pause, resume, display, recovery and timeout fallback use the appropriate phase duration without granting extra time through passive activity.

## Stable interface during ordinary actions (2026-12-12)

Dice rolls and other ordinary state updates must preserve unchanged resource icons, card artwork, player panels and controls rather than recreate the whole visible interface. Update changed counters, text, availability and legally changed pieces in place. Retained controls must use the latest game state and valid action handlers; preserve applicable keyboard focus, input selections, scroll positions and accessible card help. New games, mode changes and changes to the actual displayed items may replace their affected elements. This extends the existing board and camera stability requirement to the surrounding interface without changing game rules, authority, timers or mobile layout.
