"""Safe terminal failure codes shared by the collection parent and shot producer."""
import json
import os
from pathlib import Path
import re
import subprocess
import traceback
from urllib.error import HTTPError, URLError

REASON_PATH_ENV = "FULLCOURT_COLLECTION_REASON_PATH"
FAILURE_REASONS = frozenset({
    "source-error", "source-timeout", "http-403", "http-error", "empty-response",
    "invalid-response", "validation-error", "source-changed",
})
SCRIPTS = Path(__file__).resolve().parent
SITE = re.compile(r"[a-z_][a-z0-9_]{0,39}:[0-9]{1,5}")


class EmptyResponse(ValueError):
    pass


class InvalidResponse(ValueError):
    pass


class ValidationFailure(ValueError):
    pass


class SourceChanged(ValidationFailure):
    """The provider's schedule moved while it was being read; a later read can succeed."""


def failure_reason(error):
    if isinstance(error, HTTPError):
        return "http-403" if error.code == 403 else "http-error"
    if isinstance(error, URLError):
        return "source-timeout" if isinstance(error.reason, TimeoutError) else "source-error"
    if isinstance(error, (TimeoutError, subprocess.TimeoutExpired)):
        return "source-timeout"
    if isinstance(error, EmptyResponse):
        return "empty-response"
    if isinstance(error, InvalidResponse):
        return "invalid-response"
    if isinstance(error, SourceChanged):
        return "source-changed"
    if isinstance(error, ValidationFailure):
        return "validation-error"
    return "source-error"


def failure_site(error):
    """Where a validation failed: the innermost FullCourt function and line, never a value."""
    if failure_reason(error) != "validation-error":
        return None
    site = None
    for frame, line in traceback.walk_tb(error.__traceback__):
        code = frame.f_code
        if Path(code.co_filename).resolve().parent == SCRIPTS and code.co_name != "require":
            candidate = f"{code.co_name}:{line}"
            if SITE.fullmatch(candidate):
                site = candidate
    return site


def write_failure_reason(error):
    path = os.environ.get(REASON_PATH_ENV)
    if path:
        site = failure_site(error)
        try:
            Path(path).write_text(json.dumps({"schemaVersion": 1, "reason": failure_reason(error),
                                              **({"site": site} if site else {})}))
        except OSError:
            pass


def read_failure(path):
    """The child's allowlisted reason and, for a validation failure, its code location."""
    try:
        if path.stat().st_size > 1024:
            return "source-error", None
        value = json.loads(path.read_text())
        site = value.get("site")
        if (set(value) - {"site"} == {"schemaVersion", "reason"} and type(value["schemaVersion"]) is int
                and value["schemaVersion"] == 1 and value["reason"] in FAILURE_REASONS
                and (site is None or value["reason"] == "validation-error"
                     and isinstance(site, str) and SITE.fullmatch(site))):
            return value["reason"], site
    except (OSError, ValueError, TypeError, AttributeError):
        pass
    return "source-error", None


def read_failure_reason(path):
    return read_failure(path)[0]
