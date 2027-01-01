# Complete restart settings

## Approved scope

Product Owner request, 2026-12-11: restarting should allow the game mode and every applicable setup option to be selected again. Architect classification: `complex`, because the entry points span local lifecycle and the existing shared-room setup flow. D048 records the approved behavior.

## Local games

Both Restart and Change Map open the existing dialog, now titled **Set up a new local game**. The pass-device screen provides the same entry points. Current settings prefill the mode, players, Bots, optional Classic rules, map and seed. Draft changes do not alter the active match.

- Classic supports the existing selected map's capacity; choosing more players or Bots does not silently switch maps.
- Harbor Co-op uses the standard board with exactly two players and at most one local Bot. Classic-only optional rules are unavailable.
- Forced-ship maps retain their existing rules and preserve the manual Harbor Ships preference when leaving them.
- Invalid settings disable Start new game and show a useful validation message.
- Cancel and Escape restore the previous paused/running state and exact remaining action-clock time. The current board, hand, Undo state and camera remain intact.
- Start new game validates the complete draft before replacing the match and uses the existing local initialization, including fresh gameplay randomness.

## Online rooms

Restart and Change Map use the existing host-only return-to-setup operation. An ongoing match requires confirmation before ending; a finished match can return directly. The room, invitation, seated identities and spectators remain available. Everyone sees the host's mode, map, seed and optional-rule changes, then seated players ready again before the host starts.

Switching to a mode or map with insufficient capacity is rejected without evicting players. Existing role selection in the lobby remains available. Online games do not acquire Bot controls.

## Verification

The focused browser fixture is `scripts/qa-restart-settings.mjs`. It covers a local draft's unchanged state and clock, Cancel/Escape, the pass-device entry point, Classic/Co-op transitions, local Bot count, optional rules and capacity validation. Existing local-map tests retain board/camera and forced-ship coverage. Session tests cover ready reset, same-room identity and rejected capacity reductions; the existing multiplayer browser fixtures now explicitly complete setup after Restart.

`scripts/qa-room-restart-settings.mjs` runs two real browser clients against the existing signaling Worker on loopback. It verifies host and guest permissions, stable room/invitation identities, ready-state reset, and Classic/Co-op/Classic reconfiguration. The loopback test uses no public tunnel or new infrastructure.

This is a setup interaction change. The game reducers, private/public projection, transport, infrastructure and main branch are outside its scope.
