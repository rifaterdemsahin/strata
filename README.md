# 🚀 Strata Local AI — M1 Max Control Deck & Lifecycle Manager

Manage the **install, run, maintenance, and removal** of local AI using **[Strata](https://github.com/Niko1221/Strata)** on an Apple Silicon Mac (tested on **Apple M1 Max, 64 GB Unified Memory**), plus a **Fly.io ↔ MacBook Pro WebSocket Bridge** so you can send prompts from the hosted Fly.io UI directly to your Mac's local Metal engine.

## 🔗 Live Links

- **🌐 Hosted Control Deck (Fly.io):** https://strata-local-ai.fly.dev/
- **📘 How-To Guide & Example (Fly.io):** https://strata-local-ai.fly.dev/guide.html
- **🧠 Models, Capabilities & SWE Scores (Fly.io):** https://strata-local-ai.fly.dev/models.html
- **📖 M1 Max Journey Log (Fly.io):** https://strata-local-ai.fly.dev/journey.html
- **⚔️ Strata vs LM Studio & Models (Fly.io):** https://strata-local-ai.fly.dev/strata-vs-lmstudio.html
- **💻 Local Control Deck (Port 30082):** http://localhost:30082/
- **⚡ Local Strata Metal API (Port 30083):** http://127.0.0.1:30083/v1
- **📦 GitHub Repository:** https://github.com/rifaterdemsahin/strata

---

## 📁 Project Structure

- [index.html](index.html) — Interactive Control Deck, live Hello World runner, and Install / Run / Maintain / Remove command panels.
- [journey.html](journey.html) — Step-by-step M1 Max engineering log, including the CORS/port-collision fixing stage and verified 33.5 tok/s Hello World capture.
- [strata-vs-lmstudio.html](strata-vs-lmstudio.html) — Supported models on Apple Silicon (64 GB) and architecture comparison against LM Studio.
- [scripts/strata-manage.sh](scripts/strata-manage.sh) — All-in-one CLI lifecycle script (`install`, `plan`, `run`, `serve`, `bridge`, `hello`, `status`, `maintain`, `update`, `stop`, `uninstall`).
- [scripts/serve-ui.py](scripts/serve-ui.py) — Local static server + same-origin `/api/strata/*` proxy on port `30082`.
- [scripts/bridge.mjs](scripts/bridge.mjs) — Outbound WebSocket bridge connecting `127.0.0.1:30083` on your MacBook Pro to `wss://strata-local-ai.fly.dev/bridge/connect`.
- [server.js](server.js) — Fly.io Node.js server serving the static pages and bridging `/api/strata/*` requests to your connected Mac.
- [Dockerfile](Dockerfile) & [fly.toml](fly.toml) — Fly.io deployment configuration (`strata-local-ai`).

---

## ⚡ Quick Start on Apple Silicon

```bash
# 1. Install Strata Terminal (~/.local/bin/strata)
./scripts/strata-manage.sh install

# 2. Preview model & memory plan (Inkling-2-Mini SQ-10, 10.5 GB)
./scripts/strata-manage.sh plan

# 3. Launch local Metal inference server on port 30083
./scripts/strata-manage.sh run

# 4. Run Hello World via curl
./scripts/strata-manage.sh hello

# 5. Start local Control Deck UI + proxy on port 30082
./scripts/strata-manage.sh serve

# 6. Bridge your MacBook Pro to Fly.io (use https://strata-local-ai.fly.dev from anywhere)
./scripts/strata-manage.sh bridge
```

## 🛠️ Maintenance & Clean Removal

```bash
# Check health, components, updates, and logs
./scripts/strata-manage.sh status
./scripts/strata-manage.sh maintain

# Update Strata engine & restart model cleanly
./scripts/strata-manage.sh update

# Stop server and completely remove Strata binaries, models, and state
./scripts/strata-manage.sh uninstall
```
