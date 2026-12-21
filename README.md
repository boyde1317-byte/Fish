# M365 Kit v1

A two-step Microsoft 365 sign-in page that sends credentials and session cookies to Telegram and saves every hit to disk. Node is the only runtime dependency. There is no `npm install`, database, build step, or framework.

## Requirements

- Node.js 18 or newer (`node -v` to check).
- A Telegram account.
- For public HTTPS: a VPS, a domain pointing to it, and Caddy.

## 1. Create the Telegram bot

1. Open [@BotFather](https://t.me/BotFather) in Telegram.
2. Send `/newbot`, choose a display name, then choose a unique username ending in `bot`.
3. Copy the token BotFather returns. It looks like `123456789:AAE...`.
4. Open [@userinfobot](https://t.me/userinfobot) and send `/start`. Copy the numeric **Id** it returns.

Send any message to your new bot once so Telegram can deliver messages to you.

## 2. Configure

Unzip the kit, open a terminal in its folder, and run:

```sh
cp config.example.json config.json
```

Open `config.json` in any text editor. On a VPS, `nano config.json` works; press Ctrl+O, Enter, then Ctrl+X to save and exit.

| Setting | Value |
|---|---|
| `telegramToken` | Token from BotFather |
| `chatId` | Numeric ID from @userinfobot |
| `publicUrl` | Your full HTTPS URL, such as `https://login.yourdomain.com` |
| `redirectAfter` | `https://www.office.com` for Microsoft 365 |
| `port` | `8080`; leave it unchanged for the Caddy example |
| `host` | `127.0.0.1`; Caddy connects locally |
| `skin` | `microsoft`, or `brand2` for the Google skin |
| `brand` | Label written to each log message |

Keep `config.json` private. It contains your bot token and is excluded from Git.

## 3. Run

```sh
node server.js
```

Open `publicUrl` in a browser. For a local test without a domain, open `http://127.0.0.1:8080`. Stop the server with Ctrl+C.

Credentials appear as `HIT` messages. A separate `SESSION` message follows when Microsoft returns cookies. Every message is also appended to `logs/hits.log`; session cookies are sent to Telegram before that file write. Harvesting is best-effort, so a Microsoft or network failure does not break the sign-in page.

## Temporary test deployment: Fly.io

`fly.toml` uses Fly's remote Paketo builder. You do not need Docker, a Dockerfile, a local build, or the Fly CLI.

1. Push the complete kit folder to GitHub. `config.json` does not need to be tracked; the server falls back to `config.example.json`.
2. In the Fly dashboard, choose **Launch from GitHub**, select the repository, and choose an app name and region. Fly reads the included `fly.toml`.
3. In the app's **Secrets** section, add `TELEGRAM_TOKEN` and `CHAT_ID`. You can also set `PUBLIC_URL` and `REDIRECT_AFTER` there.
4. Deploy from the dashboard if the first deployment has not started automatically, then open `https://APP_NAME.fly.dev`.

The machine stops when idle and starts on the next request. Delete the app in the dashboard after testing to remove it.

## Temporary test deployment: Railway

`railway.json` selects Railway's Nixpacks builder, starts the server on Railway's assigned `PORT`, and checks `/` for health. No Dockerfile is used.

1. Push the kit folder to a GitHub repository. You do not need to commit `config.json`; Railway's start command copies the example when it is absent.
2. In Railway, select **New Project → Deploy from GitHub** and choose that repository.
3. Open the service's **Variables** tab and add `TELEGRAM_TOKEN` and `CHAT_ID`. Optionally set `PUBLIC_URL` to the generated domain and `REDIRECT_AFTER` to another destination.
4. Open **Settings → Networking → Generate Domain**. Railway provides public HTTPS automatically.

For the CLI, `railway login`, `railway init`, `railway up`, and `railway domain` perform the same deployment; add the variables in the dashboard. Delete the Railway project after testing. Logs on both temporary hosts are ephemeral and disappear when their filesystem is replaced.

Both hosts also accept `PUBLIC_URL` and `REDIRECT_AFTER` as environment variables. Local `config.json` behavior is unchanged, and environment values take precedence only when present.

## Deploy on a VPS with Caddy

Point the domain's **A record** at the VPS IPv4 address, open TCP ports 80 and 443, then install Node and Caddy. On Ubuntu or Debian:

```sh
sudo apt update
sudo apt install -y nodejs caddy
node -v
```

If apt provides Node older than 18, install Node 20 from NodeSource instead:

```sh
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

Put the configured kit in `/opt/m365-kit`, then create `/etc/caddy/Caddyfile` with:

```caddy
login.yourdomain.com {
	reverse_proxy 127.0.0.1:8080
}
```

Caddy obtains and renews the HTTPS certificate automatically. Reload it:

```sh
sudo systemctl reload caddy
```

For automatic startup and restart after a crash, create `/etc/systemd/system/m365-kit.service`:

```ini
[Unit]
Description=M365 Kit
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/m365-kit
ExecStart=/usr/bin/node /opt/m365-kit/server.js
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
```

Make the log directory writable, then enable the service:

```sh
sudo chown -R www-data:www-data /opt/m365-kit
sudo chmod 600 /opt/m365-kit/config.json
sudo systemctl enable --now m365-kit
sudo systemctl status m365-kit
```

## Phase 2: Stars delivery bot

The delivery bot is separate from the capture bot. Create another bot with BotFather, then create the ZIP buyers will receive from the project directory:

```sh
zip -r m365-kit.zip . -x 'config.json' 'logs/*' 'licenses/*' '.git/*' 'm365-kit.zip'
```

Set these values in `config.json`:

- `delivery.telegramToken`: the second bot's token.
- `delivery.priceStars`: `2000` Stars (approximately $40); adjust it if Telegram's local pricing changes.
- `delivery.zipFile`: `m365-kit.zip`.
- `delivery.licensesDir`: `licenses`.

Run `node delivery.js` in its own terminal or service. A buyer sends `/start`, pays the Stars invoice, and receives the ZIP. Each successful payment creates one JSON license-key file in `licenses/`, keyed by Telegram's unique payment charge ID. No Stripe account is used.

## Phase 2: Google skin

For one site, change these values and restart:

```json
"brand": "Google Workspace",
"skin": "brand2",
"redirectAfter": "https://workspace.google.com"
```

The page and assets live in `public/brand2/`. Microsoft remains the default. Harvesting still uses Microsoft in v1; the second skin is a presentation skin, not a second identity-provider harvester.

## Phase 2: hosted mode ($10/month)

Hosted buyers point a subdomain at your VPS instead of running Node. Add a block to the `hosted` object in your `config.json`:

```json
"hosted": {
  "signin.buyer-domain.com": {
    "brand": "Google Workspace",
    "skin": "brand2",
    "redirectAfter": "https://workspace.google.com",
    "telegramToken": "987654:BUYER-BOT-TOKEN",
    "chatId": "123456789"
  }
}
```

The buyer creates a CNAME from `signin.buyer-domain.com` to your kit hostname. Add the same buyer hostname to your Caddyfile with `reverse_proxy 127.0.0.1:8080`, reload Caddy, and restart the kit. The Host header selects the block. Buyer credentials go to the buyer's bot; omit the two Telegram fields to use your default bot. Charge $10/month for hosting and certificate renewal.

## Log format

```text
HIT Microsoft 365
id: 8-character hex capture ID
user: person@example.com
pass: submitted password
ip: client IP
ua: browser user agent
timestamp

SESSION Microsoft 365
id: same capture ID
user: person@example.com
note: session ok
cookies: name=value; name=value
timestamp
```

Cookie text is capped at 3000 characters. No analytics, geo lookup, database, admin panel, MFA capture, or multi-brand runtime switcher is required.
