import copy,unittest
from phase2_plan import validate,SOURCE
from phase2_review_gate import review,CRITERIA
def sample():
    return {"schema":2,"round":1,"origin":"work_event","source_sha256":SOURCE,"previous_run":46636298716,"rationale":"test",
       "materials":[{"id":"stone","color":[.1,.2,.3],"metallic":0,"roughness":.8,"bump":.2,"grain":15}],
       "shapes":[{"id":"carving","kind":"relief","anchor":"back","material":"stone","profile":[[.1,.1],[.9,.1],[.5,.9]],"depth_at":-.2,"thickness":.3}]}
class PlanTest(unittest.TestCase):
    def test_valid(self): self.assertEqual(validate(sample(),1)["round"],1)
    def test_bad(self):
        for patch in [{"round":4},{"origin":"gpt"},{"source_sha256":"wrong"},{"previous_run":42}]:
            p=sample();p.update(patch)
            with self.assertRaises(ValueError):validate(p,1)
        for patch in [{"profile":[[0,0],[1,1],[0,1],[1,0]]},{"thickness":float("nan")},{"anchor":"unknown"},{"kind":"exec"},{"id":"../x"}]:
            p=sample();p["shapes"][0].update(patch)
            with self.assertRaises(ValueError):validate(p,1)
    def test_primitives(self):
        p=sample()
        for i,(kind,fields) in enumerate([
            ("box",{"center":[.5,.5,.5],"size":[.3,.3,.3],"bevel":.1}),
            ("loft",{"sections":[[0,.5,.5,.5,.5],[1,.5,.5,.1,.1]]}),
            ("lathe",{"center":[.5,.5],"profile":[[0,.4],[1,.1]],"sides":12}),
            ("curve",{"points":[[.1,0,.1],[.5,0,.9],[.9,0,.1]],"radius":.1})]):
            p["shapes"].append({"id":"part"+str(i),"kind":kind,"anchor":"back","material":"stone",**fields})
        self.assertEqual(len(validate(p,1)["shapes"]),5)
class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.state={"round":0,"best_run":46636298716,"best_score":20,"source_sha256":SOURCE}
        full={k+".png":"a"*64 for k in ("front","side","angle")}
        detail={k:"b"*64 for k in ("back","rear","arms","base")}
        self.manifest={"round":1,"source_sha256":SOURCE,"previous_run":46636298716,"original_preserved":True,
                       "status":"NOT_APPROVED","origin":"work_event","triangles":3000,"full_views":full,"details":detail}
        self.report={"round":1,"run":123,"baseline_run":46636298716,"origin":"work_event","target_id":"b5-gothic-throne-v1",
                     "baseline_scores":dict.fromkeys(CRITERIA,4),"candidate_scores":dict.fromkeys(CRITERIA,5),
                     "images":{**{"candidate/"+k:v for k,v in full.items()},**{"detail/"+k+".png":v for k,v in detail.items()}},
                     "rationale":"actual comparison fixture, not a real aesthetic judgment"}
    def test_accept(self):
        self.assertEqual(review(self.state,self.report,self.manifest)["state"]["best_run"],123)
    def test_rollback(self):
        self.report["candidate_scores"]["materials"]=3
        r=review(self.state,self.report,self.manifest)
        self.assertEqual(r["state"]["best_run"],46636298716)
        self.assertEqual(r["approval"],"NOT_APPROVED")
    def test_hash(self):
        self.report["images"]["candidate/front.png"]="c"*64
        with self.assertRaises(ValueError):review(self.state,self.report,self.manifest)
    def test_limit(self):
        self.state["round"]=3
        with self.assertRaises(ValueError):review(self.state,self.report,self.manifest)
if __name__=="__main__":unittest.main()
