"""Strict declarative plan boundary. No executable AI-supplied code."""
import math,re,json
SOURCE="e2e6d47ad250055fca87e4460b50396211dc9ba7bcdb0e6dec225bc9ddae5f35"
ANCHORS={"back","seat","arm_left","arm_right","dais","step0","step1","step2","pier_left","pier_right"}
def need(ok,msg):
    if not ok:raise ValueError(msg)
def number(x,l,h):
    need(type(x) in (int,float) and math.isfinite(x) and l<=x<=h,"numeric bound")
def vec(x,n,l,h):
    need(isinstance(x,list) and len(x)==n,"vector size")
    for v in x:number(v,l,h)
def ident(x):
    need(isinstance(x,str) and re.fullmatch(r"[a-z][a-z0-9_]{0,31}",x),"identifier")
def keys(x,k):
    need(type(x) is dict and set(x)==set(k.split()),"unknown/missing fields")
def series(x,l,h):
    need(isinstance(x,list) and l<=len(x)<=h,"series length")
def ascending(x):
    need(all(a[0]<b[0] for a,b in zip(x,x[1:])),"nonascending sections")
def validate(p,round_no):
    keys(p,"schema round origin source_sha256 previous_run rationale materials shapes")
    need(type(round_no) is int and 1<=round_no<=3 and type(p["round"]) is int and p["round"]==round_no,"round cap")
    need(p["schema"]==2 and p["origin"]=="work_event" and p["source_sha256"]==SOURCE,"source binding")
    need(type(p["previous_run"]) is int and p["previous_run"]>0,"previous run")
    if round_no==1:need(p["previous_run"]==46636298716,"first baseline")
    need(isinstance(p["rationale"],str) and 1<=len(p["rationale"])<=2000,"rationale")
    series(p["materials"],1,8);mids=set()
    for m in p["materials"]:
        keys(m,"id color metallic roughness bump grain");ident(m["id"])
        need(m["id"] not in mids,"duplicate material");mids.add(m["id"])
        vec(m["color"],3,0,1);number(m["metallic"],0,1);number(m["roughness"],.15,1)
        number(m["bump"],0,.5);number(m["grain"],2,60)
    series(p["shapes"],1,36);ids=set()
    extras={"box":"center size bevel","relief":"profile depth_at thickness","loft":"sections","lathe":"center profile sides","curve":"points radius"}
    for s in p["shapes"]:
        need(type(s) is dict and s.get("kind") in extras,"shape kind")
        k=s["kind"];keys(s,"id anchor material kind "+extras[k]);ident(s["id"])
        need(s["id"] not in ids,"duplicate shape");ids.add(s["id"])
        need(s["anchor"] in ANCHORS and s["material"] in mids,"anchor/material")
        if k=="box":
            vec(s["center"],3,-.5,1.5);vec(s["size"],3,.015,1.5);number(s["bevel"],0,.25)
        elif k=="relief":
            series(s["profile"],3,20)
            for v in s["profile"]:vec(v,2,-.35,1.35)
            number(s["depth_at"],-.6,1.5);number(s["thickness"],.02,.7)
            # Reject self-intersecting and zero-area 2D profiles.
            q=s["profile"];need(len(set(map(tuple,q)))==len(q),"duplicate vertices")
            def cross(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
            need(abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(q,q[1:]+q[:1])))>.0001,"zero area")
            for i,a in enumerate(q):
                b=q[(i+1)%len(q)]
                for j,c in enumerate(q):
                    if j==i or j==(i+1)%len(q) or i==(j+1)%len(q):continue
                    d=q[(j+1)%len(q)]
                    need(not (cross(a,b,c)*cross(a,b,d)<0 and cross(c,d,a)*cross(c,d,b)<0),"self intersection")
        elif k=="loft":
            series(s["sections"],2,12)
            for v in s["sections"]:
                vec(v,5,-.5,1.5);number(v[3],.02,1.3);number(v[4],.02,1.5)
            ascending(s["sections"])
        elif k=="lathe":
            vec(s["center"],2,-.25,1.25);series(s["profile"],2,12)
            for v in s["profile"]:
                vec(v,2,-.35,1.35);number(v[1],.02,.65)
            ascending(s["profile"]);need(type(s["sides"]) is int and 6<=s["sides"]<=24,"sides")
        else:
            series(s["points"],2,12)
            for v in s["points"]:vec(v,3,-.5,1.5)
            need(all(a!=b for a,b in zip(s["points"],s["points"][1:])),"duplicate path points")
            number(s["radius"],.02,.25)
    return p
if __name__=="__main__":
    import sys
    p=json.load(open(sys.argv[1],encoding="utf8"))
    validate(p,int(sys.argv[2]))
    print("PHASE2_PLAN_VALID")
