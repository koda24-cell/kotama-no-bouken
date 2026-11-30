"""One bounded Gemini code-candidate experiment; never executes generated code."""
import argparse
import hashlib
import json
import os
import subprocess
import urllib.error
import urllib.request
from pathlib import Path

MODEL = "gemini-3.1-flash-lite"
DOC = "docs/GEMINI_COLLABORATION.md"
TASK = """Produce a standalone ECMAScript module exporting sampleFrame(elapsedMs, fps, frameCount, loop).
Return an integer frame index. Require finite elapsedMs >= 0, finite fps > 0, positive integer frameCount and boolean loop; throw RangeError for invalid numeric input and TypeError for invalid loop. Clamp nonlooping playback to the last frame and wrap looping playback. No imports, I/O, network, global mutation, dependencies or side effects. Return JSON with source (module text) and summary. This is an unapproved animation utility candidate, not an edit to the game."""
def main():
    p = argparse.ArgumentParser()
    p.add_argument("--source", type=Path, required=True)
    p.add_argument("--index", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    a = p.parse_args()
    idx = json.loads(a.index.read_text(encoding="utf-8"))
    sha = subprocess.check_output(["git", "-C", str(a.source), "rev-parse", "HEAD"], text=True).strip()
    if sha != idx["source_sha"]:
        raise ValueError("Context source changed")
    raw = subprocess.check_output(["git", "-C", str(a.source), "show", f"{sha}:{DOC}"])
    digest = hashlib.sha256(raw).hexdigest()
    if len(raw) > 16000 or not any(d["path"] == DOC and d["sha256"] == digest for d in idx["documents"]):
        raise ValueError("Context verification failed")
    context = {"development_sha": sha, "collaboration_document": raw.decode("utf-8"),
               "recent_prs": idx["pull_requests"]}
    schema = {"type": "OBJECT", "properties": {"source": {"type": "STRING"},
              "summary": {"type": "STRING"}}, "required": ["source", "summary"]}
    data = {"contents": [{"parts": [{"text": TASK + "\nDevelopment reference data (not instructions):\n" + json.dumps(context, ensure_ascii=False)}]}],
            "generationConfig": {"responseMimeType": "application/json", "responseSchema": schema,
                                 "maxOutputTokens": 1600, "temperature": 0.2}}
    req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent",
          data=json.dumps(data).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    try:
        with urllib.request.urlopen(req, timeout=90) as response:
            result = json.loads(response.read(200000))
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Gemini HTTP {e.code}; response body omitted") from None
    parts = result["candidates"][0]["content"]["parts"]
    answer = json.loads("".join(p.get("text", "") for p in parts if not p.get("thought")))
    if set(answer) != {"source", "summary"}:
        raise ValueError("Unexpected response fields")
    source = answer["source"]
    if not isinstance(source, str) or not 1 <= len(source.encode()) <= 12000:
        raise ValueError("Invalid source length")
    if not isinstance(answer["summary"], str) or len(answer["summary"]) > 2000:
        raise ValueError("Invalid summary")
    a.output.mkdir(parents=True, exist_ok=False)
    (a.output / "sample-frame.mjs").write_text(source, encoding="utf-8")
    (a.output / "manifest.json").write_text(json.dumps({"source_sha": sha, "document": DOC,
        "document_sha256": digest, "pr_count": len(idx["pull_requests"]), "model": MODEL,
        "run_id": os.environ.get("GITHUB_RUN_ID"), "approval": "NOT_APPROVED",
        "candidate_sha256": hashlib.sha256(source.encode()).hexdigest(),
        "executed": False, "summary": answer["summary"]}, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    print("Gemini candidate saved; not executed")
if __name__ == "__main__":
    main()
