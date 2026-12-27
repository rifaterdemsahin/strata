#!/usr/bin/env python3
"""
Local UI server + same-origin proxy for Strata (/api/strata/* -> http://127.0.0.1:30081/*).
Avoids browser CORS issues when calling the local Strata inference server from index.html.
"""
import http.server
import os
import sys
import urllib.error
import urllib.request

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 30082
STRATA_UPSTREAM = os.environ.get("STRATA_UPSTREAM", "http://127.0.0.1:30083").rstrip("/")
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class StrataUIHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/api/strata/"):
            self._proxy("GET")
        else:
            super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/strata/"):
            self._proxy("POST")
        else:
            self.send_error(405, "Method Not Allowed")

    def _proxy(self, method):
        target_path = self.path[len("/api/strata"):]
        target_url = f"{STRATA_UPSTREAM}{target_path}"
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else None

        headers = {}
        if "Content-Type" in self.headers:
            headers["Content-Type"] = self.headers["Content-Type"]
        if "Authorization" in self.headers:
            headers["Authorization"] = self.headers["Authorization"]

        req = urllib.request.Request(target_url, data=body, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                resp_body = resp.read()
                self.send_response(resp.status)
                self.send_header(
                    "Content-Type",
                    resp.headers.get("Content-Type", "application/json"),
                )
                self.end_headers()
                self.wfile.write(resp_body)
        except urllib.error.HTTPError as e:
            err_body = e.read()
            self.send_response(e.code)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(err_body)
        except Exception as e:
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            msg = (
                f'{{"error": "Strata upstream unreachable at {STRATA_UPSTREAM}", '
                f'"detail": "{str(e).replace(chr(34), chr(39))}"}}'
            )
            self.wfile.write(msg.encode("utf-8"))


if __name__ == "__main__":
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), StrataUIHandler)
    print(f"Serving Strata Control Deck at http://localhost:{PORT} (proxying /api/strata -> {STRATA_UPSTREAM})")
    httpd.serve_forever()
