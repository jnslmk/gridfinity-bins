"""Serve the browser-only build on http://127.0.0.1:5051/

All geometry runs client-side via manifold-3d WASM — no Python backend needed.
"""
import http.server
import os
import socket
import sys

DEFAULT_PORT = 5051
DIR = os.path.join(os.path.dirname(__file__), "..", "docs")


def _free_port(start=DEFAULT_PORT):
    for port in range(start, start + 100):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise RuntimeError(f"No free port found in range {start}–{start+99}")


def main():
    addr = "0.0.0.0" if "--public" in sys.argv else "127.0.0.1"
    port = _free_port()
    os.chdir(DIR)
    server = http.server.HTTPServer(
        (addr, port),
        http.server.SimpleHTTPRequestHandler,
    )
    print(f"Serving browser build at http://{addr}:{port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down.", flush=True)
        server.server_close()


if __name__ == "__main__":
    main()
