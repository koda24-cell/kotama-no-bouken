"""WebFetch pre-tool boundary; never logs the input."""
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

def decision(payload, config):
    if payload.get("tool_name") != "WebFetch":
        return "deny"
    url = payload.get("tool_input", {}).get("url")
    if not isinstance(url, str) or any(ord(c) < 33 for c in url):
        return "deny"
    try:
        parsed = urlsplit(url)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username is not None or parsed.password is not None or parsed.port not in (None, 443):
            return "deny"
    except ValueError:
        return "deny"
    allowed = {r[len("WebFetch(domain:"):-1] for r in config["permissions"]["allow"]
               if r.startswith("WebFetch(domain:") and r.endswith(")") and "*" not in r}
    return "allow" if parsed.hostname.lower() in allowed else "ask"

def main():
    try:
        path = Path(__file__).resolve().parents[2] / ".claude/settings.json"
        result = decision(json.load(sys.stdin), json.loads(path.read_text(encoding="utf-8")))
    except (OSError, ValueError, TypeError, AttributeError, KeyError):
        result = "deny"
    if result != "allow":
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse",
            "permissionDecision": result, "permissionDecisionReason": "Kotama: unapproved or invalid web destination"}}))
    return 0

if __name__ == "__main__":
    sys.exit(main())
