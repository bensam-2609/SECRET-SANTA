# Secret Santa

Needs Node.js 18+ (no npm install).

## Run
    node server.js            # http://localhost:3000
    PORT=8080 node server.js  # custom port

First visit: add names + set the organizer password -> Generate pairs.
Then share the link. Data is saved in data.json (delete it to wipe everything).

## Get a public link (friends don't need any login)
Easiest, free, no account: Cloudflare quick tunnel
    cloudflared tunnel --url http://localhost:3000
It prints an https://xxxx.trycloudflare.com link. Keep your computer and
the tunnel running while people use it. The link changes each time.

Alternative: ngrok (`ngrok http 3000`), or deploy to any host that runs Node
(a VPS, Fly.io, Railway, Render...). On hosts with a temporary disk, data.json
can be lost on restart — use a persistent volume (DATA_FILE=/path/data.json).
