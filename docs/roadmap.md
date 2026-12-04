# Grimrank Roadmap
_Updated 2026-11-29_

## Destination
A public, social, game-style lifting app on the web: anyone signs up, logs workouts, and ranks up each muscle from F to DX in a dark "system window" look, with quests, level-ups, a ranked body figure, friends, leaderboards, a feed and guilds. Website first (free tiers, no deadline). **Demo-grade, store-ready:** public and demoable as a portfolio piece, not run as a real production service (no real user base, no uptime promise), but finished and polished enough to wrap and submit to the App Store whenever the user decides. Separate from Ascend: new repo, new database, new notes.

## Decisions so far
- **Name: Grimrank** — dark tone + the F→DX rank ladder; "lift" names rejected; Awaken/Arise/IronRank/LiftRank/GymLevels/Umbral already exist. No exact match found 2026-11-29 (nearby: GrimIron, a Warhammer workout repo). (user, 2026-11-29)
- **Users: any lifter with their own private account, plus social** — public app, not a personal tool. (user, round 1)
- **v1 = logging + programs, muscle ranks F→DX, quests + rewards, dashboard + figure** — the same core as Ascend. (user, round 1)
- **Social v1 = friends + profiles, leaderboards, activity feed, guilds/parties** — all four picked. (user, round 4)
- **No AI features at all** — not in the app, no MCP connector. (user, round 1)
- **Keep Ascend's design concepts**: System Blue look (near-black, cyan glow, square frames, condensed uppercase headings), tier ladder, quest/level-up moments, plain fast logging list. (user, first message)
- **The shadow orc is Grimrank's main mascot** — keep its design (Ascend's orc layers as the base) and grow Grimrank's own original art around it: poses, form-guide pictures, prompts, share cards. (user, 2026-11-29)
- **Stack: Cloudflare Workers API + React (Vite, TS) frontend** — Workers don't sleep on the free tier; Django on Render would. (user, round 5)
- **Free tiers, no deadline** — ship when ready. (user, round 4)
- **Totally separate environment** — new repo `C:\dev\projects\grimrank`, new database, own notes folder; nothing shared with Ascend at runtime. (user, first message)
- **No Solo Leveling names or assets in the public app** — public release; rename Ascend terms like "Monarch Gaze" and avoid "Hunter", "Arise", "Shadow Monarch". (my call: legal safety for a public app)
- **Feature list added from a reference app (2026-11-29)** — kept what fits a social, game-style app; adapted "offline-first, no accounts" because social needs accounts. (user, pasted list)
- **Logging works offline; an account is required** — friends, boards and guilds need a server, but a gym with bad signal must not block a set. (my call, from the pasted privacy section + social v1)
- **Privacy baseline: no third-party analytics or trackers, no ads, data never sold, full export** — keeps the spirit of the pasted privacy section. (my call)
- **Progress photos stay on the device** — never uploaded; matches how the user handles their own photos. (my call)
- **Food scan = barcode only** (free food database), no photo scanning — photo scanning needs AI, which is out. (my call, from "no AI")
- **Food data = Open Food Facts + USDA FoodData Central + our own Filipino list + user custom foods** — both APIs are free (OFF: barcodes, ODbL, credit + share-alike on its data; USDA: generic foods, public domain, free key); Filipino coverage is weak in both, and FNRI's PhilFCT has no API and isn't downloadable. (user asked for a library/API; my research 2026-11-29)
- **No guest mode** — an account is required from the start. (user, 2026-11-29)
- **Phone features (haptics etc.) kept shallow for now** — website first. (user, 2026-11-29)
- **Demo-grade, store-ready** — public demo, not real production; built so an App Store release later needs a wrapper, not a rewrite. (user, 2026-11-29)
- **Store path later: wrap the React app with Capacitor** — one codebase for web, iOS and Android; haptics and notifications come from its plugins then. (my call, follows "store-ready")
- **Exercise library = Ascend's seeded list + muscle mapping, copied.** (user, 2026-11-29)
- **Filipino food list starts USDA-sourced only**, every value with a source; mixed dishes later. (user, 2026-11-29)
- **Filipino list stays ingredients only**: no ready-made dishes (adobo, sinigang etc.). Instead the Food screen gets a **Create dish** button: the user builds their own dish from ingredients (any food in search, with grams), it is saved as their own food with kcal and protein per 100 g worked out from the ingredients, and can be logged like any other food. (user, 2026-12-04)
- **Build loop for Phases 1–6** — design in `docs/superpowers/specs/2026-11-29-build-loop-design.md`. (user, 2026-11-29)
- **Seeded demo world** — a one-click demo account with months of fake history, plus bot friends, a guild and a filled leaderboard, so the social side shows something without real users. (my call, follows "demo")
- **Database: Supabase Postgres** — friends, feed, boards and guilds are relational queries; RLS guards each user's data; user already knows it. Free plan = 2 projects (Ascend + Grimrank), 500 MB. (user locked in, 2026-11-29)
- **Auth: Supabase Auth, email + password only** — included free; no Google sign-in, so no Sign in with Apple needed for the store. (user locked in, 2026-11-29)
- **Email: Gmail SMTP now (dedicated Grimrank Gmail + app password), Resend later** — Resend and Supabase's built-in mail both need an owned domain to email strangers; switch to Resend when the domain is bought. (user, 2026-11-29)
- **Keep-alive: daily Cloudflare cron ping** — the free Supabase project pauses after 7 idle days, likely for a demo. (my call, same as Ascend)
- **Two-stage build: automated features first, supervised design after** — Phases 1–6 are built with little hand-holding using the System Blue look as the working default (no design stops); Phase 7 is the user going screen by screen to redesign. Saves design effort on screens whose features may still change. (user, 2026-11-29)
- **Form guides: orc with the worked muscles glowing** (Ascend's 26 muscle masks) + short how-to steps for every exercise; full illustrations only for the top 20–30 later; new art only for mascot poses, level-ups, empty screens and share cards. (user locked in, 2026-11-29)

## Phases
### Phase 1 — Foundation (target: TBD)
- [x] New repo, new Supabase project, Gmail SMTP and keep-alive cron set up
- [x] Sign up / sign in / password reset, deployed on workers.dev, empty Status screen in the System Blue look
- [x] Privacy baseline in place from day one (no trackers, privacy page draft)
- Demo: a stranger can create an account, reset the password through the local mailbox, and land on the empty Status screen.
### Phase 2 — Logging and routines
- [x] Build reusable routines from exercise templates; start a workout in one tap (a routine, the last session, or empty)
- [x] Clean active-session screen: log sets fast, per-exercise rest timers (sound + visual cue); works offline
- [x] Exercise library with form guides (orc muscle highlight + how-to steps per exercise)
- [x] Session summary: total volume, duration, PRs and per-exercise details; training history
- Demo: log a full workout from a routine start to finish, offline in the middle, and see the summary and history.
### Phase 3 — Ranks, quests and motivation
- [x] Muscles rank up F→DX from real logs; quest picker, session-end reward, level-ups, streaks
- [x] Motivation from the orc mascot: prompts and accountability check-ins (missed-day nudge, weekly check-in)
- [x] Workout reminders (push notifications on the installed web app)
- Demo: finish a session and watch a muscle rank up, with the quest reward and level-up.
### Phase 4 — Dashboard and figure
- [x] PC dashboard with the ranked body figure, body-part stats, volume and progress charts
- Demo: the PC dashboard shows the orc glowing in each muscle's tier colour, with charts.
### Phase 5 — Body and food
- [x] Weigh-ins, body measurements, physique notes, progress photos (on-device only), with charts
- [x] Food log next to workouts: meals, calories and protein vs targets, barcode scan (Open Food Facts), generic foods (USDA), a starter Filipino food list, custom foods
- Demo: log a day of meals (barcode, generic, custom) next to a workout, plus a weigh-in and measurements.
### Phase 6 — Social
- [x] Friends and public profiles (privacy settings per profile)
- [x] Leaderboards and activity feed
- [x] Guilds/parties with shared quests
- [x] Shareable workout summary cards (image in the System Blue look)
- Demo: two accounts are friends, in one guild, on a leaderboard, and see each other in the feed.
### Phase 7 — Design pass (user-supervised)
- [ ] Screen inventory: every screen and state listed with a screenshot (phone + PC)
- [ ] Go screen by screen with the user: review, decide changes, mockup if needed, build, approve; one screen at a time
- [ ] Cross-screen pass: consistency of type, spacing, glow, motion, mascot use; accessibility check (contrast, tap sizes, reduced motion)
- [ ] Final design rules written down (style guide) so later screens follow them
### Phase 8 — Public website launch
- [ ] Landing page, privacy policy and terms, account deletion, report/block, rate limits
- [ ] Data backup: export and import (JSON/CSV)
- [ ] Seeded demo world: demo account, bot friends, guild and leaderboard; resets itself
- [ ] Portfolio README with screenshots, a short video, and the demo link
### Phase 9 — App Store (only when the user decides)
- [ ] Capacitor wrapper, app icons and splash, native haptics and notifications
- [ ] Store checklist: in-app account deletion, privacy labels, Sign in with Apple if any social sign-in is offered, review notes with a demo login

## Not yet specified (fog of war)
- **Name check** — Grimrank looked free in one web search; confirm domain, social handles, app stores and trademark before buying a domain. Blocks: Phase 8.
- **Leaderboard fairness** — how to stop fake logs from topping boards; low priority for a demo, matters before the store. Blocks: Phase 9.
- **Guild rules beyond the defaults** (loop starts with max 10 members, owner kick, weekly shared quest, report) — blocks: nothing.
- **Mascot art pipeline** — style sheet + prompt template for new orc poses so they stay consistent. Blocks: Phase 3.
- **FatSecret free Premier for students** — could add country datasets; check eligibility and terms. Blocks: nothing yet.
- **Open Food Facts limits** — ~15 product reads/min per IP; cache looked-up products. Blocks: Phase 5.
- **Importing a user's Ascend history** — blocks: nothing yet.

## Out of scope
- AI features of any kind — user said none.
- Coach accounts — user picked social, not coaches.
- Native iOS/Android apps before the website launch — website first; Phase 9 wraps the same app.
- Real production operations (on-call, uptime, scaling for many users) — it's a demo until the user decides otherwise.
- Paid hosting — free tiers only for now.
- "100% on device, no accounts" — conflicts with social v1; replaced by offline logging + privacy baseline.
- Photo-based food scanning — needs AI.
- The reference app's branding (its gym-bro mascot and community) — Grimrank has its own orc mascot and its own guilds.
- Guest mode — user said ignore it.
- Haptics and deeper phone features — later, after the website.
