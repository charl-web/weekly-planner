# Ask Claude

An **Ask Claude** button. Pick a prompt (*Plan my day*, *Plan my week*, *Work on a task*, *Review my time*, or your own question), check the text, and it opens in Claude with your plan already filled in. You press send in Claude.

**Version:** 1.0.0 · **Type:** feature · **Off** until you switch it on

## Is anything sent to Claude automatically?
No. Nothing runs in the background and Week Planner never contacts Claude itself. Only when you click **Open in Claude** does it open the Claude app (or claude.ai) with the text you saw, and nothing is sent until you press send there. Switch the module off and nothing about Claude remains in Week Planner.

## Install
**It comes with the app** (from 2.2.1 modules). To install it again: download [Week-Planner-module-ask-claude.zip](https://github.com/charl-web/weekly-planner/raw/main/packs/Week-Planner-module-ask-claude.zip), then **Settings → Modules → Install pack (.zip)…**.

## Set it up
1. You need your own Claude account. The [Claude desktop app](https://claude.ai/download) is recommended; claude.ai in the browser works too.
2. **Settings → Modules → Ask Claude**: switch it on. **Options → Open in**: *The Claude desktop app* or *claude.ai in my browser* → **Save** → **Done**.

## Use it
1. Click **Ask Claude** in the top bar.
2. Choose a prompt:
   - **Plan my day:** today's meetings, blocks and planned tasks with times, plus Asana tasks due this week or overdue.
   - **Plan my week:** the next five days on your planner plus tasks due soon.
   - **Work on a task:** pick a task; Claude gets its name, board, due date and link.
   - **Review my time:** today's plan next to what you tracked in Everhour.
   - **My own question:** a blank box.
3. Add anything in **Anything to add?** or edit the text directly.
4. Click **Open in Claude**, check it there and press send.

If Claude has your Asana connector, it can open the task links and update tasks for you.

## Settings
| Setting | What it does |
|---|---|
| Open in | The Claude desktop app (falls back to the browser if it isn't installed), or claude.ai in the browser. |

## Good to know
- It uses your Claude plan's normal usage. There's no extra cost.
- Claude reads about the first 14,000 characters of a prompt; a day or week plan is well under that.
