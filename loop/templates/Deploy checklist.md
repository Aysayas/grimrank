# Deploy checklist

Things only the user can do before Grimrank goes live.

- [ ] Create the cloud Supabase project: the hosted database and auth the app talks to.
- [ ] Create a Gmail account and put its app password into Supabase SMTP: sign-up and reset emails need a sender.
- [ ] Create a Cloudflare account and run `wrangler login`: hosting and deploys go through it.
- [ ] Set up the keep-alive cron: stops the free Supabase project from pausing when idle.
- [ ] Get a USDA FoodData Central API key: every nutrition number needs a source.
- [ ] Generate production push keys: web push will not work without them.
