"""Serve the Flask backend with LRU STL cache."""
import os
import socket
import sys
import warnings

DEFAULT_PORT = 5050

warnings.filterwarnings("ignore", message="Boolean operation unable to clean")
warnings.filterwarnings("ignore", message="Unable to clean")

from app import app


def _free_port(start=DEFAULT_PORT):
    for port in range(start, start + 100):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
    raise RuntimeError(f"No free port in range {start}–{start+99}")


def main():
    debug = "--no-debug" not in sys.argv
    # Use env var so Werkzeug's debug reloader child reuses the same port.
    port_str = os.environ.get("GRIDFINITY_PORT")
    port = int(port_str) if port_str else _free_port()
    os.environ["GRIDFINITY_PORT"] = str(port)
    print(f"Flask backend at http://127.0.0.1:{port}/")
    app.run(host="127.0.0.1", port=port, debug=debug, threaded=True)
