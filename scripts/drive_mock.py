"""A tiny stand-in for Google Drive's resumable upload, so throttling can be tested.

Endpoints (all on 127.0.0.1:8799):
  POST /token                 -> {access_token, expires_in}
  POST /upload               -> 200 + Location: /put/<n>
  PUT  /put/<n>              -> 503 while the fail counter is open, then 200 {id}
  POST /control?fails=N      -> how many PUTs should fail before succeeding
  GET  /stats                -> counters

Google throttles with 403 rateLimitExceeded or 503 backendError; this mock answers
503 with a body shaped like Google's so the worker's error path is exercised
without touching the couple's real Drive.
"""
from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8799
state = {"fails_left": 0, "puts": 0, "ok": 0, "starts": 0, "tokens": 0}
lock = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):  # keep the test output clean
        pass

    def _send(self, code: int, body: bytes = b"", headers: dict | None = None):
        self.send_response(code)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        if body:
            self.wfile.write(body)

    def do_GET(self):  # noqa: N802
        if self.path == "/stats":
            with lock:
                self._send(200, json.dumps(state).encode(), {"content-type": "application/json"})
            return
        self._send(404, b"nope")

    def do_POST(self):  # noqa: N802
        length = int(self.headers.get("content-length") or 0)
        if length:
            self.rfile.read(length)

        if self.path.startswith("/token"):
            with lock:
                state["tokens"] += 1
            self._send(200, json.dumps({"access_token": "mock-token", "expires_in": 3600}).encode(),
                       {"content-type": "application/json"})
            return

        if self.path.startswith("/control"):
            n = 0
            if "fails=" in self.path:
                n = int(self.path.split("fails=")[1].split("&")[0])
            with lock:
                state["fails_left"] = n
            self._send(200, json.dumps(state).encode(), {"content-type": "application/json"})
            return

        if self.path.startswith("/upload"):
            with lock:
                state["starts"] += 1
                n = state["starts"]
            self._send(200, b"", {"location": f"http://127.0.0.1:{PORT}/put/{n}"})
            return

        self._send(404, b"nope")

    def do_PUT(self):  # noqa: N802
        length = int(self.headers.get("content-length") or 0)
        if length:
            self.rfile.read(length)
        with lock:
            state["puts"] += 1
            fail = state["fails_left"] > 0
            if fail:
                state["fails_left"] -= 1
            else:
                state["ok"] += 1
        if fail:
            body = json.dumps({
                "error": {
                    "code": 503,
                    "message": "Backend Error",
                    "errors": [{"reason": "backendError", "domain": "global"}],
                }
            }).encode()
            self._send(503, body, {"content-type": "application/json"})
            return
        self._send(200, json.dumps({"id": f"mock-file-{state['ok']}"}).encode(),
                   {"content-type": "application/json"})


def serve() -> ThreadingHTTPServer:
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


if __name__ == "__main__":
    s = serve()
    print(f"drive mock on http://127.0.0.1:{PORT}")
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        s.shutdown()
