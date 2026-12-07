"""Preview-only server for Hue of the Day (NOT part of the game).

Serves dist/client with two stubs so the real built client renders outside
Reddit's runtime:
- window.devvit.context stub (username Man467) so splash.tsx doesn't crash
- GET /api/state mock (fresh daily state, 0 guesses)
No game files are modified; this server is only for screenshots.
"""
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "dist" / "client"
SHIM = b"<script>window.devvit={context:{username:'Man467'}};</script>"

MOCK_STATE = {
    "type": "state",
    "state": {
        "day": "2026-12-04",
        "guesses": [],
        "won": False,
        "finished": False,
        "target": None,
        "streak": 0,
        "bestStreak": 0,
        "played": 0,
        "wonCount": 0,
        "distribution": {"1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0},
        "playedToday": 0,
        "wonToday": 0,
    },
}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if self.path == "/api/state":
            body = json.dumps(MOCK_STATE).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path in ("/splash.html", "/game.html"):
            data = (ROOT / self.path.lstrip("/")).read_bytes()
            data = data.replace(b"<script type=\"module\"", SHIM + b"<script type=\"module\"", 1)
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8902), Handler).serve_forever()
