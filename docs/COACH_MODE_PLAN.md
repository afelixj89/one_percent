# One Percent: Coach Mode plan

Written 2026-12-20. Status: phases 0 to 2 and the redesign are built and deployed to https://one-percent-34e0c.web.app. Phases 3 (App Store) and 4 (photo recognition) are not built.

## The goal

Stop writing workouts down. The app already knows what you should be doing, so at the gym you mostly tap **Done**.

## Recommendation

Build the guided plan first and photo recognition later. A 12-week plan removes almost all the typing: the app knows the exercise, weight and reps before you start. A photo could name the machine, but I found no evidence that a phone photo reliably reads the selected weight, so you would still confirm it.

## How it feels

**Opening the app:** "Are you at the gym?"

- **Yes:** today's first exercise, with a target such as *Bench press, set 1 of 3: 45 lb x 8*.
  - **Done** logs the target in one tap.
  - **Adjust** records what you actually did.
  - After each exercise: **Easy / Right / Too hard**.
  - Also: rest timer, skip, swap exercise, and **Something hurts** (stops that exercise, no increase next time).
- **No:** edit the plan, view history and progress.

The first time you do an exercise, you enter what you did. That is your starting point.

Start with just asking. Automatic gym detection by location needs an extra permission and can wait.

## The 12-week plan

- Pick training days, exercises for each day, sets and a rep range (for example 3 sets of 8 to 12).
- Start from a template and edit it, or build your own.
- A missed day moves to the next training day instead of being lost.
- Week 7 is a suggested lighter week. It can be skipped.

## How the weight goes up

No AI is needed. These are fixed rules, so you can always see why a number was suggested.

The American College of Sports Medicine (2009) advises adding **2 to 10%** once you can do 1 to 2 reps more than your target in two sessions in a row, with smaller increases for small muscles and larger ones for big muscles.

You pick a level per exercise:

| Level | What happens |
|---|---|
| **Steady** | Add 1 rep each good session. At the top of the range, add the smallest weight step and go back to the bottom. |
| **Standard** (default) | The 2 to 10% rule above. If the smallest step is bigger than 10%, use the smallest step. |
| **Stretch** | Try a heavier weight now, with a step-down if you miss. |

**Your example, 40 lb x 8:**

- 45 lb is a 12.5% jump and 50 lb is 25%. Both are above the guideline, so they are Stretch attempts.
- Stretch offers 50. If you miss, the next set is 45.
- If 45 is also too heavy, the next set is 42.5 if your gym has it, otherwise 40 for more reps.

Safety rules (my proposed defaults, not from research):

- Missed target two sessions in a row: drop about 10% and rebuild.
- Two or more weeks off: restart about 10% lighter.
- Never raise the weight after "Too hard" or "Something hurts".

Each exercise has its own weight step (5 lb dumbbells, 5 or 10 lb machines), which you can change.

## Cardio

| Machine | Record |
|---|---|
| Running / treadmill | time, distance, speed or pace, incline |
| Elliptical / bike / rower | time, level, pace or distance |

Change one thing per session (time, speed or level), in small amounts. The app needs new fields for level and incline.

## Progress, like a stock chart

- Line per exercise with ranges **1M / 3M / 6M / 1Y / All** and **% change** since you started.
- Personal records marked on the line.
- One overall **strength score**: the average % change across your main lifts.
- Planned vs. actual for each week of the plan.
- Cardio: pace, distance and level over time.

## Photo recognition (later, optional)

1. Photograph the machine.
2. A vision model suggests the exercise and you confirm.
3. The app fills in your planned weight and you adjust if needed.

Most useful when a machine is taken or you train at an unfamiliar gym.

- **Cost:** roughly $0.30 per 1,000 photos with Claude Haiku 5.5. This is an estimate from list prices, so test accuracy on your own gym's machines first.
- **Needs:** a small server function so the API key is never inside the app. With Firebase that means the pay-as-you-go (Blaze) plan.
- **Privacy:** ask permission before the first photo and name who receives it. Don't store photos.
- A natural paid "Pro" feature, since each use costs money.

## App Store checklist

| Item | Today |
|---|---|
| Apple Developer account ($99/year) | Not confirmed |
| Sign in with Apple, expected because we offer Google sign-in (guideline 4.8) | Missing |
| Delete account and all its data from inside the app (5.1.1(v)) | Missing |
| Privacy policy, linked in the app and in App Store Connect (5.1.1) | Missing |
| App privacy answers in App Store Connect, including Firebase | Not done |
| Privacy manifest reasons for required-reason APIs | Check at build time |
| "Not medical advice, check with a doctor" notice (1.4.1) | Missing |
| Consent screen before sending photos to an AI service (5.1.2(i)) | With photo feature |
| New age-rating questions | Not done |
| Built with the iOS 26 SDK or newer | Check at submission |
| Own app icon and splash (still the Expo defaults) | Missing |
| iOS bundle identifier in `app.json` | Missing |
| Native Google sign-in (today's setup is web only) | Missing, needs a development build |
| Apple in-app purchases for anything paid (3.1.1) | With monetization |
| Demo login for the reviewer, old test accounts removed | Not done |
| EU trader status, if selling in the EU | Not done |

Check Apple's current rules again right before submitting.

## Build order

| Phase | What | Done when |
|---|---|---|
| 0 | Fix the trend chart (its scale starts at zero, so gains look flat). Save each set as it happens, on the phone first, so a lost signal or closed app loses nothing. | A gain is visible on the chart; a workout survives closing the app. |
| 1 | Plan builder, "At the gym?" flow, progression levels | You finish a real workout mostly by tapping Done. |
| 2 | Stock-style progress screen, extra cardio fields | You can see % change over 3 months. |
| 3 | App Store checklist, then TestFlight | The app is on your iPhone through TestFlight. |
| 4 | Photo recognition | It names your gym's machines well enough to save time. |

New data needed: the plan, each exercise's settings (level, rep range, weight step), and for each set the target next to what you did plus how hard it felt.

## Decisions for later

| Question | Default if you don't care |
|---|---|
| Fixed weekdays, or "next workout in line"? | Fixed weekdays |
| Default level? | Standard |
| Pounds only? | Yes |
| Free vs. paid? | Plan and tracking free; photo and advanced charts paid |

## Sources

- [ACSM 2009 progression position stand (PDF)](https://sfu.ca/~ryand/kin343/ACSMresistance.pdf). ACSM published a newer stand in 2026; I only saw summaries of it, and found no new load-increase rule in them.
- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Apple upcoming requirements](https://developer.apple.com/news/upcoming-requirements/)
- [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) and [vision token guide](https://platform.claude.com/docs/en/build-with-claude/vision)
