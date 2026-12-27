import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const BRIDGE_TOKEN = process.env.BRIDGE_TOKEN || "strata-dev-bridge";
const GIT_COMMIT = process.env.GIT_COMMIT || "local";
const DEPLOYED_AT = process.env.DEPLOYED_AT || new Date().toISOString();
const FLY_APP_URL = "https://strata-local-ai.fly.dev/";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".sh": "text/plain; charset=utf-8",
  ".py": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png"
};

let activeBridge = null;
let bridgeConnectedAt = null;
let bridgeDevice = null;
const pendingRequests = new Map();

function sendJson(res, status, obj) {
  const payload = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
  });
  res.end(payload);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
    });
    res.end();
    return;
  }

  if (url.pathname === "/api/meta") {
    sendJson(res, 200, {
      flyUrl: FLY_APP_URL,
      gitCommit: GIT_COMMIT,
      deployedAt: DEPLOYED_AT,
      repoUrl: "https://github.com/rifaterdemsahin/strata"
    });
    return;
  }

  if (url.pathname === "/api/bridge/status") {
    sendJson(res, 200, {
      connected: Boolean(activeBridge && activeBridge.readyState === 1),
      connectedAt: bridgeConnectedAt,
      device: bridgeDevice
    });
    return;
  }

  if (url.pathname.startsWith("/api/strata/")) {
    if (!activeBridge || activeBridge.readyState !== 1) {
      sendJson(res, 502, {
        error: "MacBook Pro bridge is not connected",
        detail: "Run ./scripts/strata-manage.sh bridge on your MacBook Pro to connect to Fly.io."
      });
      return;
    }

    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const id = crypto.randomUUID();
      const targetPath = url.pathname.slice("/api/strata".length) + url.search;
      const body = Buffer.concat(chunks).toString("utf8");

      const timer = setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id);
          sendJson(res, 504, { error: "Bridge request timed out after 120s" });
        }
      }, 120_000);

      pendingRequests.set(id, { res, timer, startedAt: Date.now() });

      activeBridge.send(
        JSON.stringify({
          type: "http_request",
          id,
          method: req.method,
          path: targetPath,
          headers: {
            "content-type": req.headers["content-type"] || "application/json"
          },
          body
        })
      );
    });
    return;
  }

  // Serve static files
  let relPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(__dirname, safePath);

  if (!fullPath.startsWith(__dirname) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const ext = path.extname(fullPath);
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Access-Control-Allow-Origin": "*"
  });
  fs.createReadStream(fullPath).pipe(res);
});

const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (url.pathname !== "/bridge/connect") {
    socket.destroy();
    return;
  }

  const token = url.searchParams.get("token") || req.headers["x-bridge-token"];
  if (token !== BRIDGE_TOKEN) {
    socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    if (activeBridge && activeBridge.readyState === 1) {
      activeBridge.close(1000, "Replaced by newer bridge connection");
    }
    activeBridge = ws;
    bridgeConnectedAt = new Date().toISOString();
    bridgeDevice = url.searchParams.get("device") || "Apple Silicon Mac";

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString("utf8"));
        if (msg.type === "http_response" && pendingRequests.has(msg.id)) {
          const { res, timer, startedAt } = pendingRequests.get(msg.id);
          pendingRequests.delete(msg.id);
          clearTimeout(timer);
          const bridgeRoundtripMs = Date.now() - startedAt;
          const macLocalMs = typeof msg.localMs === "number" ? msg.localMs : 0;
          const flyRegion = process.env.FLY_REGION || "local";
          res.writeHead(msg.status || 200, {
            "Content-Type": msg.contentType || "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Expose-Headers":
              "X-Strata-Route, X-Fly-Region, X-Bridge-Device, X-Bridge-Roundtrip-Ms, X-Mac-Local-Ms",
            "X-Strata-Route": `Fly.io(${flyRegion}) -> WSS -> ${bridgeDevice || "Mac"} -> 127.0.0.1:30083`,
            "X-Fly-Region": flyRegion,
            "X-Bridge-Device": bridgeDevice || "Apple Silicon Mac",
            "X-Bridge-Roundtrip-Ms": String(bridgeRoundtripMs),
            "X-Mac-Local-Ms": String(macLocalMs)
          });
          res.end(msg.body || "");
        }
      } catch (err) {
        console.error("Bridge message error:", err);
      }
    });

    ws.on("close", () => {
      if (activeBridge === ws) {
        activeBridge = null;
        bridgeConnectedAt = null;
        bridgeDevice = null;
      }
    });
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Strata Control Deck & Bridge listening on 0.0.0.0:${PORT}`);
});
