"""Serve the browser-only build on http://127.0.0.1:5051/

All geometry runs client-side via manifold-3d WASM — no Python backend needed.
"""
import http.server
import os
import sys

PORT = 5051
DIR = os.path.join(os.path.dirname(__file__), "..", "web")


def main():
    addr = "0.0.0.0" if "--public" in sys.argv else "127.0.0.1"
    os.chdir(DIR)
    server = http.server.HTTPServer(
        (addr, PORT),
        http.server.SimpleHTTPRequestHandler,
    )
    print(f"Serving browser build at http://{addr}:{PORT}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down.")
        server.server_close()


if __name__ == "__main__":
    main()
