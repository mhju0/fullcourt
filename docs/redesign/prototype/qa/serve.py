"""Loopback static server for the redesign gallery: threaded, with a deep listen queue so parallel QA never gets connection resets."""
import functools, http.server, os, sys

class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
Server(("127.0.0.1", port), functools.partial(Quiet, directory=root)).serve_forever()
