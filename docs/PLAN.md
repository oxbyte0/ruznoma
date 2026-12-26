# Plan

One list for all ideas from the notes and chats, with a decision for each. Written on 25 December 2026. `docs/STATE.md` says what is done.

## For whom

People in Tajikistan first, then the rest of Central Asia. When two ideas compete, the one that helps there wins: Tajik texts, local prayer times, rates and holidays, weak computers, bad internet, Telegram.

## Rules for every decision

1. Items stay on the person's computer. There is no server of ours and no telemetry.
2. Everything is free and the code is open (MIT). Decided by the author on 25 December 2026; the paid version, its licences and the seller's panel were removed.
3. A function must take over a decision or a piece of work, handle a bad day, and say why it did what it did.
4. A number is measured, comes from a named source, or is marked as a guess.
5. Worship is never scored. A missed prayer is asked about, never assumed.

## Steps

| Step | What a person gets | Test that must pass | Guess, hours | State |
|---|---|---|---|---|
| 0 | Texts and data that may be used; page tests inside the project | the word and rights checks run with `npm run check` | 8 | done, open points below |
| 1 | Encrypted backups by themselves; a prayer log that tells the truth | a changed byte is noticed; old ticks never count as "in time" | 16 | done |
| 3 | Learning the Quran by heart; similar verses | no day over its limit; ten missed days lose nothing; one right answer for each question | 30 | done, needs a reader who knows the Quran by heart |
| 4 | Progress, goal of the day, garden, milestones | ten small tasks are worth less than one important one; a missed Fajr ends only its own count | 10 | done |
| 7 | "After the task": order in the plan of the day, later tasks move along, no circles | the order of 5 survives 1000 random moves; a circle cannot be chosen | 7 | done |
| 7b | Honest durations: the usual time and the time that is enough in 8 of 10 cases | right on held-out tasks in 70 to 90 % | 4 | later |
| 8 | Day solver and repair | never worse than the present planner in 10 000 random days | 30 | later |
| 9 | Money forecast and bank file import | the range holds 70 to 90 % of real days | 24 | later |
| 10 | Search over everything | under 50 ms for 50 000 entries | 8 | later |
| 11 | What users ask for, by the number of requests | one test for each | | later |

## What others charge for (looked up in December 2026)

| Function | Where it costs money | Here |
|---|---|---|
| Sync between computers, encrypted end to end | Obsidian Sync, 4 to 5 dollars a month | built, through a folder of your own |
| Version history of notes | Notion keeps 7 days for free; Obsidian Sync 1 or 12 months | built: two days in full, then by day and week |
| Notes as a website | Obsidian Publish, 8 to 10 dollars a month for each site | built, as files for any free hosting |
| Files larger than 5 MB in notes | Notion | built, up to 200 MB |
| Calendar view, saved filters, reminders | paid plans of Todoist and TickTick | built |
| Editing by several people at once, comments, rights | Notion | no. It needs a server that sees who works with whom |
| Writing by a language model | Notion, others | no. Texts would leave the computer |
| Notes on a phone | Obsidian and Notion have apps | the web version opens on a phone |

## What was learned from Telegram Desktop

Only read, nothing copied: its code is under the GPL and this project is under MIT.

| There | Here |
|---|---|
| Files are written beside the old one, then renamed, with checks when they are read | the same since the first version, and a copy for each of 14 days |
| What could not be sent stays in line and goes out later | built: waiting alerts survive the end of the program and go out at once after the computer wakes |
| Waiting times grow after each failure, with a limit | the same |
| A mode that saves power, and a switch for drawing without the graphics card | built: light mode and drawing with the processor, both also by themselves |
| Updates carry a signed list | the same; new is handing them out in turn |

## Ideas from the feature list

| Idea | Decision | Reason |
|---|---|---|
| Days in a row for each prayer and for all five | built | Counts only marks whose time is known |
| Freeze for prayers | no | A prayer is made up, not frozen. Made-up prayers have their own count |
| Rest days for habits, up to three | built | Forgives one bad day |
| Points and levels | built for tasks, focus and habits | Priority decides, so many small tasks do not win |
| Points for prayer or the Quran | no | See rule 5. Days and milestones only |
| Garden of focus blocks | built | A plant does not wither when a block is cut short |
| Goal of the day | built | At most three small things |
| Leaderboards, comparison, sharing | no | Needs a server and hurts part of the users |
| Gifts for spending money, points for passwords | no | Wrong behaviour to reward |
| Password health like a watchtower | exists | Health check in Passwords, with leak check |
| Prayer lock for the whole screen | no | A person at work or in need could be locked out. Reminders exist |
| Filters like in mail programs | built for tasks | Words with rules, saved as buttons |
| Links between tables, formulas | no | Turns a planner into a database tool |
| Calendar | built, a month with dragging | Weeks later, together with the solver |
| Ramadan and fasting mode | later, before February 2027 | Times for suhoor and iftar are shown already |
| Loud alarm for Fajr | later | A computer that sleeps cannot ring. The phone calendar file exists |
| Rules for news | later | Hiding a source exists |
| Templates for projects | later | After step 7 |
| Themes and frames for money | no | Does not solve a problem |

## Updates

The program updates itself from GitHub releases. The earlier objection, that an unsigned update could be replaced on the way, is met by the project's own signature, which costs nothing. A paid Windows certificate would only remove the warning of Windows at the first installation.

## Alerts

| Idea | Decision | Reason |
|---|---|---|
| Telegram and nine other places | built | Reminders reach the phone without a server of ours |
| Sending while the computer is off | no | Needs a server. ntfy can hold messages for a time; later, if asked |
| Writing tasks to the bot | later | The bot would then need checks of who writes |
| WhatsApp | no | No free way that is allowed; a webhook can reach a gateway of the person |

## Rights to texts and data

| Text or data | State |
|---|---|
| Latin letters for verses | made by our own rules now; the text of tanzil.net is out |
| Quran text and the two translations, quranenc.com | allowed if unchanged and named. Compare with the newest version before each release |
| Similar verses | list by Waqar144, CC0; pairs found by the program are marked |
| Coin prices, CoinGecko | named and linked. The free plan asks for the name to be shown, which it is |
| Recitations, Himalayas, Jobicy, quranreflect.com, the table of shuroiulamo.tj | not asked yet. A letter to each is still right |
| News sites | the program reads public feeds as any reader does |
