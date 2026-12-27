#!/usr/bin/env node
/**
 * bridge.mjs — Connects local Strata on MacBook Pro (http://127.0.0.1:30083)
 * to the hosted Fly.io Control Deck via outbound WebSocket.
 */
import os from "node:os";

const FLY_URL = (process.env.FLY_BRIDGE_URL || "wss://strata-local-ai.fly.dev/bridge/connect").replace(/\/+$/, "");
const LOCAL_STRATA = (process.env.STRATA_UPSTREAM || "http://127.0.0.1:30083").replace(/\/+$/, "");
const BRIDGE_TOKEN = process.env.BRIDGE_TOKEN || "strata-dev-bridge";
const DEVICE_NAME = process.env.BRIDGE_DEVICE || `${os.hostname()} (${os.arch()})`;

let reconnectDelayMs = 2000;

function connect() {
  const wsUrl = `${FLY_URL}?token=${encodeURIComponent(BRIDGE_TOKEN)}&device=${encodeURIComponent(DEVICE_NAME)}`;
  console.log(`[bridge] Connecting to ${FLY_URL} -> forwarding to ${LOCAL_STRATA}`);
  const ws = new WebSocket(wsUrl);

  ws.addEventListener("open", () => {
    console.log(`[bridge] Connected! Fly.io can now reach ${LOCAL_STRATA} on ${DEVICE_NAME}`);
    reconnectDelayMs = 2000;
  });

  ws.addEventListener("message", async (event) => {
    let msg;
    try {
      msg = JSON.parse(typeof event.data === "string" ? event.data : event.data.toString());
    } catch {
      return;
    }

    if (msg.type !== "http_request") return;

    const targetUrl = `${LOCAL_STRATA}${msg.path}`;
    try {
      const fetchOpts = {
        method: msg.method || "GET",
        headers: msg.headers || {}
      };
      if (msg.method !== "GET" && msg.method !== "HEAD" && msg.body) {
        fetchOpts.body = msg.body;
      }

      const t0 = performance.now();
      const resp = await fetch(targetUrl, fetchOpts);
      const body = await resp.text();
      const localMs = Math.round(performance.now() - t0);
      ws.send(
        JSON.stringify({
          type: "http_response",
          id: msg.id,
          status: resp.status,
          contentType: resp.headers.get("content-type") || "application/json",
          localMs,
          body
        })
      );
    } catch (err) {
      ws.send(
        JSON.stringify({
          type: "http_response",
          id: msg.id,
          status: 502,
          contentType: "application/json",
          body: JSON.stringify({
            error: `Local Strata unreachable at ${LOCAL_STRATA}`,
            detail: err.message
          })
        })
      );
    }
  });

  ws.addEventListener("close", (ev) => {
    console.log(`[bridge] Disconnected (${ev.code} ${ev.reason || ""}). Reconnecting in ${reconnectDelayMs / 1000}s...`);
    setTimeout(connect, reconnectDelayMs);
  });

  ws.addEventListener("error", (err) => {
    console.error("[bridge] WebSocket error:", err.message || err);
  });
}

connect();
