# Character test: Gogeta Blue and Vegito Blue

These are the **existing** fighters in the game, not Ultra Ego variants. The requested Ultra Ego characters have not been added. Tests used headless Chromium with software rendering, not a physical Chromebook. The original game was unmodified; the test paused opponent AI event groups **only during action checks** so the opponent would not interrupt them.

| Check | Gogeta Blue | Vegito Blue |
|---|---|---|
| Selected as player | Roster ID 2; actual fighter type t56 | Roster ID 3; actual fighter type t57 |
| Match started | Yes, against Vegito | Yes, against Gogeta |
| A / D | Left and right position changes observed | Left and right position changes observed |
| W | Jump animation and upward position change observed | Jump animation and upward position change observed |
| J / K / L | Light, medium, heavy animation names observed | Light, medium, heavy animation names observed in the first run |
| P | Special animation observed in follow-up after a longer wait and charging | Special animation observed |
| O | `Ultimate_MeteorExplosion` animation observed in follow-up | `UltimateAttack_FinalKamehameha` animation observed in follow-up |
| U | No distinct move was observed in the sampled state | No distinct move was observed in the sampled state |

For the follow-up, we waited longer, held Space for five seconds, then tried P and O. Both fighters showed ultimate animations. More than one condition changed, and the sampled global variables did not reveal ki levels; this does **not** prove that charging alone enabled the moves. When U was tested after O, both fighters were still in the ultimate animation, so the Dragon Rush was not adequately tested. The tests observed animation and position changes, not whether attacks hit, damage is correct, or the match can be completed. In one follow-up Vegito's J was tried during a jump/landing and did not show a light attack; an earlier separate run showed `Attack_Light_1`.

The game reported intermittent `Unable to decode audio data` page errors in some runs. Not all attacks, combinations, modes, or real-device performance are verified.

## Reproduce in this sandbox

Start the faster server with `python3 serve.py --port 8004`, then run:

```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers node tests/character-playtest.cjs gogeta
PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers node tests/character-playtest.cjs vegito
EXTRA_KI=1 PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers node tests/character-playtest.cjs gogeta
EXTRA_KI=1 PLAYWRIGHT_BROWSERS_PATH=/opt/playwright/browsers node tests/character-playtest.cjs vegito
```

The script uses the sandbox's `/opt/playwright/node_modules/playwright` path, selects both characters through the UI, asserts selected roster IDs and battle readiness, and logs observed states. A zero exit code means the script completed those setup checks; inspect its output for the individual action observations. Raw outputs are in `tests/results/`.
