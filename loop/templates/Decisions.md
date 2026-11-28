# Decisions

Calls made for the loop. Change any of these and the loop follows on its next wake.

## From the user, 2026-11-29

- **Exercise library:** copy Ascend's seeded list and muscle mapping into Grimrank.
- **New mascot art:** use existing orc layers where they fit and labelled placeholders elsewhere; real art is made in Phase 7.
- **Filipino food list:** only staples whose values trace to USDA, each row with its source; mixed dishes (adobo etc.) wait for the user. No nutrition number without a source.
- **Local Supabase ports:** Grimrank's local Supabase uses project_id `grimrank` and ports 55320–55329 (api 55321, db 55322, studio 55323, inbucket/mailpit 55324, the rest in that range), set in `supabase/config.toml`, so it never clashes with Ascend's local stack.
- **Guilds:** max 10 members, owner can kick, one weekly shared quest (total hard sets), report button; logged as loop calls the user can change.

## Loop calls

None yet.
