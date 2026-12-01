"""Review result gate for phase2. Pure Python; no I/O or automatic approval.

Review inputs must come from actual Work visual comparison. This module checks
integrity/consistency, not the truth of an aesthetic judgment.
"""
import re
CRITERIA=("silhouette","structure","detail","materials","coherence")
def require(ok,msg):
    if not ok: raise ValueError(msg)
def score(record):
    require(type(record) is dict and set(record)==set(CRITERIA),"criteria")
    require(all(type(v) is int and 0<=v<=10 for v in record.values()),"score range")
    return sum(record.values())
def review(state,report,manifest):
    require(type(state) is dict and set(state)=={"round","best_run","best_score","source_sha256"},"state fields")
    require(type(state["round"]) is int and 0<=state["round"]<3,"round limit")
    require(type(state["best_run"]) is int and state["best_run"]>0,"best run")
    require(type(state["best_score"]) is int and 0<=state["best_score"]<=50,"best score")
    require(type(report) is dict and set(report)=={"round","run","baseline_run","baseline_scores","candidate_scores","images","rationale","origin","target_id"},"report fields")
    require(report["origin"]=="work_event" and report["target_id"]=="b5-gothic-throne-v1","review origin/goal")
    require(report["round"]==state["round"]+1 and type(report["round"]) is int,"round order")
    require(type(report["run"]) is int and report["run"]>0 and report["run"]!=state["best_run"],"candidate run")
    require(report["baseline_run"]==state["best_run"],"baseline continuity")
    require(type(report["rationale"]) is str and 1<=len(report["rationale"])<=2000,"rationale")
    require(manifest["round"]==report["round"] and manifest["source_sha256"]==state["source_sha256"],"manifest binding")
    require(manifest["previous_run"]==state["best_run"],"candidate base")
    require(manifest["original_preserved"] is True and manifest["status"]=="NOT_APPROVED" and manifest["origin"]=="work_event","source protection")
    require(type(manifest["triangles"]) is int and 0<manifest["triangles"]<=18000,"triangle bound")
    expected={**{"candidate/"+k:v for k,v in manifest["full_views"].items()},**{"detail/"+k+".png":v for k,v in manifest["details"].items()}}
    require(set(expected)=={"candidate/front.png","candidate/side.png","candidate/angle.png","detail/back.png","detail/rear.png","detail/arms.png","detail/base.png"},"complete evidence")
    require(all(type(v) is str and re.fullmatch(r"[0-9a-f]{64}",v) for v in expected.values()),"digest format")
    require(report["images"]==expected,"review evidence mismatch")
    baseline=score(report["baseline_scores"]);candidate=score(report["candidate_scores"])
    # A changed baseline score is not silently accepted: compare using a
    # consistent rubric, then retain prior best on ties or component regression.
    require(baseline==state["best_score"],"baseline score changed")
    improved=candidate>baseline and all(report["candidate_scores"][k]>=report["baseline_scores"][k] for k in CRITERIA)
    new_state={"round":report["round"],"best_run":report["run"] if improved else state["best_run"],"best_score":candidate if improved else baseline,"source_sha256":state["source_sha256"]}
    return {"state":new_state,"decision":"retain_new_candidate" if improved else "retain_previous_best",
            "next_round_allowed":new_state["round"]<3 and new_state["best_score"]<50,
            "approval":"NOT_APPROVED","scope":"Work aesthetic score, not user approval"}
