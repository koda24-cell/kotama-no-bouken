"""Common policy decision contract; trusted host must enforce every decision."""
from dataclasses import dataclass
import re

AGENTS = frozenset(("gpt", "claude", "gemini", "codex"))
OPS = frozenset(("file.read", "file.write", "file.delete", "qa.run",
                 "github.read", "github.propose", "github.push", "github.merge",
                 "github.force_push", "github.delete", "network.fetch",
                 "mcp.call", "shell.run", "policy.change"))
QA = frozenset(("offline-probe", "offline-test-loop"))
ID = re.compile(r"[a-z0-9][a-z0-9-]{0,47}")
REPO = re.compile(r"[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+")
BRANCH = re.compile(r"spec/[a-z0-9][a-z0-9-]{0,95}")
PART = re.compile(r"[a-zA-Z0-9_.-]{1,128}")
SHA = re.compile(r"[0-9a-f]{40}")
SECRET_NAMES = frozenset((".env", "secrets", ".ssh", ".aws", ".gnupg",
                          ".azure", ".kube", ".docker", ".git", ".git-credentials",
                          ".netrc", ".npmrc", ".credentials.json", "credentials.json",
                          "id_rsa", "id_ed25519"))
PROTECTED = (".claude", ".codex", ".gemini", ".github", ".mcp.json",
             "AGENTS.md", "CLAUDE.md", "GEMINI.md", "tools/permissions",
             "tools/hooks", "tools/spec-harness", "docs/specs",
             "docs/agent-guides", ".gitignore", ".gitattributes",
             "assets")

def valid_path(path):
    return (type(path) is str and 0 < len(path) <= 1024
            and all(PART.fullmatch(p) and p not in (".", "..")
                    and not p.endswith(".")
                    for p in path.split("/")))

def under(path, prefix):
    return path == prefix or path.startswith(prefix + "/")

def secret_path(path):
    return any(p.lower() in SECRET_NAMES or p.lower().startswith(".env.")
               or p.lower().endswith((".pem", ".key", ".p12", ".pfx"))
               for p in path.split("/"))

def protected(path):
    p = path.lower()
    return any(under(p, x.lower()) for x in PROTECTED)

@dataclass(frozen=True)
class Grant:
    """Provisioned by a trusted operator; never construct from untrusted AI input."""
    agent: str
    repo: str
    branch: str
    task: str
    base_sha: str
    read: tuple
    write: tuple

    def valid(self):
        return (type(self.agent) is str and self.agent in AGENTS
                and type(self.repo) is str and bool(REPO.fullmatch(self.repo))
                and type(self.branch) is str and bool(BRANCH.fullmatch(self.branch))
                and type(self.task) is str and bool(ID.fullmatch(self.task))
                and type(self.base_sha) is str and bool(SHA.fullmatch(self.base_sha))
                and all(type(paths) is tuple and all(valid_path(p) and not secret_path(p)
                    for p in paths) for paths in (self.read, self.write))
                and all(not protected(p) and any(under(p,r) for r in self.read)
                        for p in self.write))

def result(decision, reason, op="unknown"):
    # Safe structured event; no paths, repository, arguments, or secrets.
    return {"decision": decision, "reason": reason, "operation": op}

def decide(grant, request):
    """Pure decision; ASK and DENY both mean do not execute."""
    if type(grant) is not Grant or not grant.valid():
        return result("deny", "invalid_grant")
    if type(request) is not dict:
        return result("deny", "invalid_request")
    op = request.get("operation")
    if type(op) is not str or op not in OPS:
        return result("deny", "unknown_operation")
    common = {"agent","repo","branch","task","base_sha","operation"}
    extra = {"path"} if op.startswith("file.") else {"profile"} if op == "qa.run" else set()
    if set(request) != common | extra:
        return result("deny", "invalid_request", op)
    if any(type(request[k]) is not str or request[k] != getattr(grant,k)
           for k in ("agent","repo","branch","task","base_sha")):
        return result("deny", "scope_mismatch", op)
    if op in ("policy.change","github.force_push","github.delete","github.merge","shell.run"):
        return result("deny", "prohibited_operation", op)
    if op.startswith("file."):
        path = request["path"]
        if not valid_path(path):
            return result("deny", "invalid_path", op)
        if secret_path(path):
            return result("deny", "secret_path", op)
        if op != "file.read" and protected(path):
            return result("deny", "protected_path", op)
        allowed = grant.read if op == "file.read" else grant.write
        if not any(under(path, p) for p in allowed):
            return result("deny", "path_outside_grant", op)
        if op == "file.delete":
            return result("ask", "destructive_review_required", op)
        return result("allow", "scoped_file_operation", op)
    if op == "qa.run":
        profile = request["profile"]
        if type(profile) is not str or profile not in QA:
            return result("deny", "unknown_qa_profile", op)
        return result("allow", "fixed_offline_profile", op)
    if op in ("github.read","github.propose","github.push","network.fetch","mcp.call"):
        # These operations need a separate trusted broker that binds exact
        # destination, arguments, approval and credentials. Never auto-execute.
        return result("ask", "broker_review_required", op)
    return result("deny", "default_deny", op)
