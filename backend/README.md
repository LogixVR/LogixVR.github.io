# LOGIX Chat Tetris backend

This backend runs on your own PC. It starts the Discord connection when the website first checks the backend, then keeps the bot connected while the backend process is running.

## 1. Discord setup

1. Open the Discord Developer Portal and select your bot application.
2. Under **Bot**, enable **Message Content Intent**.
3. Invite the bot to your server with **View Channel** and **Read Message History** permissions for the channel with ID `1582340567013007471`.

Keep the bot token private. Never put it in the website files or commit it to GitHub.

## 2. Run on Ubuntu

From this folder:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
read -s -p "Discord bot token: " DISCORD_BOT_TOKEN
echo
export DISCORD_BOT_TOKEN
python bot.py
```

The backend listens on port `8765`.

## 3. Make it reachable by the website

GitHub Pages visitors cannot connect to `localhost` on your PC. You must expose port 8765 through a secure HTTPS/WSS endpoint, such as a Cloudflare Tunnel. Do not expose the bot token.

Once you have the public HTTPS endpoint, open `tetris.js` and replace:

```js
const backend = window.LOGIX_TETRIS_BACKEND || "";
```

with your endpoint, for example:

```js
const backend = "https://your-public-backend.example";
```

Use the HTTPS URL, not the WebSocket URL. The website automatically uses HTTPS for health checks and WSS for the live connection. Commit the change to GitHub Pages.

The Play button stays hidden until `/health` reports that the Discord bot is connected. It hides again if the backend or Discord connection goes offline.
