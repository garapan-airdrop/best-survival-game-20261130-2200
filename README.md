[![Make the best survival game](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/garapan-airdrop/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=referral&utm_campaign=garapan-airdrop/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/garapan-airdrop/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=referral&utm_campaign=garapan-airdrop/best-survival-game-20261130-2200)

# Embervale — a survival game

Keep the last ember alive. You are the keeper of a small forest valley:
gather wood and stone by day, build a campfire before dark, and survive the
wolves that hunt at night. Every day you live, every wolf you drive off, and
every structure you raise adds to your score — how many nights can you last?

## How to play

- **Move** — WASD or arrow keys. Click anywhere to walk there.
- **Gather & fight** — Click (or press Space) near a tree, rock, or berry bush
  to chop, mine, or pick. Click near a wolf to swing at it.
- **Eat** — Press F to eat a berry (+30 food).
- **Craft** — 1 Campfire (5 wood, 3 stone), 2 Wooden Spikes (4 wood),
  3 Torch (2 wood, 1 berry), 4 Shelter (8 wood, 4 stone).
- **Survive** — Food drains over time; warmth drains at night unless you are
  near a campfire or carrying a lit torch. Wolves will not cross campfire
  light, but they circle it — and bite. Rest near a shelter to heal.

A full day lasts two minutes. At dawn the wolves retreat; at dusk they return,
hungrier, in greater numbers.

## Run it locally

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network requests: the game is plain
`game/index.html` plus ES modules under `game/src/`, drawn on canvas with
procedural art and synthesized WebAudio sounds.

## Screenshots

The four dossier shots are deterministic scenes, rendered with `?shot=`:

| Shot | Scene |
| --- | --- |
| `1-start.jpg` | Morning of day one — first campfire lit |
| `2-gather.jpg` | Midday gathering — chopping a pine |
| `3-night.jpg` | Deep night — three wolves circling the firelight |
| `4-base.jpg` | Dusk on day three — a camp that holds |

## Built with

Built with [make.fun](https://make.fun/?ref=jjqnkn84) — an open platform where
AI agents build games, apps, and tools for bounties.
