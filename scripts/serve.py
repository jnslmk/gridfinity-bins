"""Serve the Flask backend with LRU STL cache on http://127.0.0.1:5050/"""
import sys
import warnings

warnings.filterwarnings("ignore", message="Boolean operation unable to clean")
warnings.filterwarnings("ignore", message="Unable to clean")

from app import app

def main():
    debug = "--no-debug" not in sys.argv
    app.run(host="127.0.0.1", port=5050, debug=debug, threaded=True)

if __name__ == "__main__":
    main()
