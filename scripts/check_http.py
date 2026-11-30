"""Check the packaged application's HTTP controls on an ephemeral loopback listener."""

import base64
import http.cookiejar
import json
import os
import re
import secrets
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path


def check(jar):
    with tempfile.TemporaryDirectory() as folder, tempfile.TemporaryFile() as log:
        environment = dict(os.environ, SERVER_ADDRESS="127.0.0.1", SERVER_PORT="0",
                           APP_ENCRYPTION_KEY=base64.b64encode(secrets.token_bytes(32)).decode())
        environment.update(APP_ADMIN_USERNAME="", APP_ADMIN_PASSWORD="")
        process = subprocess.Popen(["java", "-jar", str(jar.resolve())], cwd=folder, env=environment,
                                   stdout=log, stderr=subprocess.STDOUT)
        try:
            deadline = time.monotonic() + 90
            while time.monotonic() < deadline and process.poll() is None:
                output = os.pread(log.fileno(), os.fstat(log.fileno()).st_size, 0)
                match = re.search(rb"Tomcat started on port (\d+)", output)
                if match:
                    exercise("http://127.0.0.1:" + match[1].decode())
                    return
                time.sleep(0.2)
            raise RuntimeError("The packaged application did not start within 90 seconds")
        finally:
            if process.poll() is None:
                process.terminate()
                try:
                    process.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


def exercise(base):
    cookies = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPCookieProcessor(cookies))
    password = secrets.token_urlsafe(24) + "aA1!"

    def call(path, status, payload=None, headers=None, method=None):
        data = None if payload is None else json.dumps(payload).encode()
        req = urllib.request.Request(base + path, data=data, method=method,
                                     headers={"Content-Type": "application/json", **(headers or {})})
        try:
            response = opener.open(req, timeout=8)
        except urllib.error.HTTPError as exc:
            response = exc
        with response:
            if response.status != status:
                raise AssertionError(f"{req.get_method()} {path}: expected {status}, got {response.status}")
            if response.headers.get("X-Content-Type-Options") != "nosniff":
                raise AssertionError("Missing nosniff response header")
            if not response.headers.get("Content-Security-Policy"):
                raise AssertionError("Missing Content-Security-Policy")
            print(f"{req.get_method()} {path} -> {status}")
            return json.loads(response.read() or b"null")

    call("/api/jobs", 200)
    call("/api/auth/session", 401)
    call("/api/auth/csrf", 204)
    token = next(c for c in cookies if c.name == "XSRF-TOKEN")
    if token.has_nonstandard_attr("HttpOnly") or token.get_nonstandard_attr("SameSite") != "Strict":
        raise AssertionError("Expected a script-readable, SameSite=Strict CSRF cookie")
    csrf = {"X-XSRF-TOKEN": token.value}
    user = {"username": "reviewer", "password": password}
    call("/api/auth/register", 201, {**user, "userType": "jobseeker"}, csrf)
    call("/api/auth/login", 200, user, csrf)
    session = next(c for c in cookies if c.name == "JSESSIONID")
    if not session.has_nonstandard_attr("HttpOnly") or session.get_nonstandard_attr("SameSite") != "Strict":
        raise AssertionError("Expected HttpOnly and SameSite=Strict on the session cookie")
    if call("/api/auth/session", 200)["username"] != "reviewer":
        raise AssertionError("Unexpected account")
    call("/api/auth/csrf", 204)
    csrf = {"X-XSRF-TOKEN": next(c.value for c in cookies if c.name == "XSRF-TOKEN")}
    call("/api/auth/logout", 204, headers=csrf, method="POST")
    call("/api/auth/session", 401)

if __name__ == "__main__":
    check(Path(sys.argv[1]))
