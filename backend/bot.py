import asyncio
import json
import os
from contextlib import suppress

import discord
from aiohttp import web

CHANNEL_ID = 1582340567013007471
HISTORY_LIMIT = 50
HOST = "0.0.0.0"
PORT = int(os.getenv("PORT", "8765"))
TOKEN = os.getenv("DISCORD_BOT_TOKEN", "")
clients = set()
discord_client = None
discord_task = None
start_lock = asyncio.Lock()

intents = discord.Intents.default()
intents.message_content = True
intents.guild_messages = True

class LogixDiscordClient(discord.Client):
    async def on_ready(self):
        print(f"Discord connected as {self.user}", flush=True)
        await broadcast({"type": "status", "ready": True})

    async def on_disconnect(self):
        await broadcast({"type": "status", "ready": False})

    async def on_message(self, message):
        if message.channel.id != CHANNEL_ID or message.author.bot:
            return
        content = message.content
        if not content:
            return
        await broadcast({
            "type": "message",
            "message": {
                "id": str(message.id),
                "author": message.author.display_name,
                "content": content
            }
        })

async def broadcast(payload):
    dead = []
    data = json.dumps(payload, ensure_ascii=False)
    for ws in tuple(clients):
        try:
            await ws.send_str(data)
        except Exception:
            dead.append(ws)
    for ws in dead:
        clients.discard(ws)

async def start_discord():
    global discord_client, discord_task
    async with start_lock:
        if discord_task and not discord_task.done():
            return
        if not TOKEN:
            print("DISCORD_BOT_TOKEN is not set.", flush=True)
            return
        discord_client = LogixDiscordClient(intents=intents)
        discord_task = asyncio.create_task(discord_client.start(TOKEN))
        await asyncio.sleep(0.2)
        if discord_task.done():
            try:
                discord_task.result()
            except Exception as error:
                print(f"Discord connection failed: {error}", flush=True)

async def health(request):
    await start_discord()
    ready = bool(discord_client and discord_client.is_ready())
    return web.json_response({"ok": True, "discord_ready": ready}, headers={"Access-Control-Allow-Origin": "*"})

async def websocket(request):
    ws = web.WebSocketResponse(heartbeat=25, max_msg_size=1024 * 1024)
    await ws.prepare(request)
    clients.add(ws)
    await start_discord()
    try:
        await asyncio.wait_for(discord_client.wait_until_ready(), timeout=20)
        channel = discord_client.get_channel(CHANNEL_ID)
        if channel is None:
            channel = await discord_client.fetch_channel(CHANNEL_ID)
        history = []
        async for message in channel.history(limit=HISTORY_LIMIT, oldest_first=True):
            if message.author.bot or not message.content:
                continue
            history.append({
                "id": str(message.id),
                "author": message.author.display_name,
                "content": message.content
            })
        await ws.send_json({"type": "history", "messages": history})
        await ws.send_json({"type": "status", "ready": True})
    except Exception as error:
        print(f"Unable to load Discord history: {error}", flush=True)
        await ws.send_json({"type": "status", "ready": bool(discord_client and discord_client.is_ready())})
    try:
        async for message in ws:
            if message.type == web.WSMsgType.ERROR:
                break
    finally:
        clients.discard(ws)
    return ws

async def options(request):
    return web.Response(status=204, headers={
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "*"
    })

async def cleanup(app):
    if discord_client:
        await discord_client.close()
    if discord_task:
        discord_task.cancel()
        with suppress(asyncio.CancelledError):
            await discord_task

app = web.Application()
app.router.add_get("/health", health)
app.router.add_get("/ws", websocket)
app.router.add_route("OPTIONS", "/health", options)
app.on_cleanup.append(cleanup)

if __name__ == "__main__":
    if not TOKEN:
        raise SystemExit("Set DISCORD_BOT_TOKEN before starting the backend.")
    print(f"LOGIX Tetris backend listening on {HOST}:{PORT}", flush=True)
    web.run_app(app, host=HOST, port=PORT)
