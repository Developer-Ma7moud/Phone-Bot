# Phone-Bot — Cloudflare Worker

Telegram bot with an Arabic admin dashboard, deployed as a Cloudflare Worker. The standalone entry point is `worker.js`; KV binding must be named `DATA`.

## Cloudflare Dashboard setup

1. Open the Worker, choose **Edit code**, paste the contents of `worker.js`, and deploy.
2. In **Settings → Bindings**, add the KV namespace binding with variable name **`DATA`** and select your existing namespace. Do not create a Secret called `DATA`.
3. In **Settings → Variables and Secrets**, add these as Secrets:
   - `ADMIN_PASSWORD`: strong dashboard password.
   - `SESSION_SECRET`: long random secret used to sign login sessions and encrypt the saved bot token. Keep it unchanged after connecting a bot; changing it makes the saved encrypted token unreadable.
   - `WEBHOOK_SECRET` (recommended): random string of 1–256 characters using letters, numbers, `_` or `-`. Telegram will send it to the Worker for webhook verification.
   - `AI_API_KEY` (optional): OpenAI API key, required only when AI is enabled.
4. Deploy the Worker again after changing bindings or secrets.
5. Open `https://YOUR-WORKER.workers.dev/admin`, log in, paste your Telegram Bot Token from BotFather in **ربط بوت Telegram**, and click **تحقق من التوكن واربط البوت**. The Worker verifies the token with Telegram, calls `setWebhook`, encrypts the token with AES-GCM, then stores the ciphertext and IV in KV. The plain token is never returned by the settings endpoint.
6. Configure your channel ID and bot welcome text. Make the bot an administrator in the channel with permission to create invite links.

The bot token is stored in KV encrypted using `SESSION_SECRET`. Anyone able to change Worker code or read the secret can access it; restrict Cloudflare account access accordingly. Avoid printing tokens in logs. `BOT_TOKEN` may alternatively be configured as a Worker Secret for legacy deployments, but it is not required when connecting through the dashboard.

## Features and Telegram behavior

- Change the admin page path from the dashboard. Use a hard-to-guess path as an extra precaution, not as the only access control.
- Optional OpenAI responses can be enabled in the dashboard after setting `AI_API_KEY`. The API endpoint is fixed to OpenAI rather than accepting arbitrary URLs.
- Paste numeric Telegram User IDs separated by commas, semicolons, Arabic commas, or newlines, or select a `.txt`/`.csv` file; the file is read locally in the browser. At most 100 unique IDs are processed per request.
- `/start` shows an explicit opt-in button. The admin invite operation sends a single-use link only to users who opted in. `/stop` removes the opt-in. The bot does not add people to channels automatically.
- Telegram Bot API cannot resolve a phone number or `@username` to a user ID, and bots cannot message users who have not started them. Non-numeric entries are returned as ignored.

## Wrangler CLI deployment

For CLI deployment, create or identify the KV namespace and replace the placeholder `id` in `wrangler.toml` with its actual namespace ID. Then configure secrets and deploy:

```sh
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
npx wrangler secret put WEBHOOK_SECRET
# Optional:
npx wrangler secret put AI_API_KEY
npx wrangler deploy
```

Do not put the namespace ID in a Secret. The binding is the `DATA` KV namespace entry in `wrangler.toml`.

## Notes

- Keep `SESSION_SECRET` stable after connecting the bot; a new secret requires reconnecting the bot to re-encrypt its token.
- The Worker uses the fixed webhook path `/telegram/webhook`, independent of the admin path.
- Obtain users' consent and comply with Telegram rules and applicable privacy laws. This project intentionally does not support unsolicited bulk messaging or adding arbitrary users.
