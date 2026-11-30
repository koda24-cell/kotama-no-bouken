"""Verify the exact prior mage ORA and ArtCraft roundtrip. No runtime assets modified."""
import hashlib, io, json, sys, zipfile, stat
from pathlib import Path, PurePosixPath
from PIL import Image, ImageChops
from xml.etree import ElementTree as ET

SHA = "72951500683f06d83da90f2a4d4406c0bab9566c673633f93364e5397d4e279c"
ZIP_SHA = "4d547fc3561d84a4f14d83e0ead20c371118981202a2d01c3c717bd72ca5df54"
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,v): p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n")
def extract(archive, dst):
    with zipfile.ZipFile(archive) as z:
        entries=z.infolist()
        assert len(entries)<=500 and sum(x.file_size for x in entries)<=120_000_000
        seen=set()
        for x in entries:
            p=PurePosixPath(x.filename)
            assert not p.is_absolute() and ".." not in p.parts and "\\" not in x.filename
            assert x.filename not in seen and not stat.S_ISLNK(x.external_attr>>16) and not x.flag_bits&1
            assert x.file_size<=40_000_000 and x.file_size<=500*max(x.compress_size,1)
            seen.add(x.filename)
        z.extractall(dst)
def diff(a,b):
    a,b=a.convert("RGBA"),b.convert("RGBA")
    assert a.size==b.size
    # Compare visually meaningful pixels, including alpha; transparent RGB is not observable.
    def premult(im):
        return Image.merge("RGBA",tuple(ImageChops.multiply(im.getchannel(c),im.getchannel("A")) for c in "RGB")+(im.getchannel("A"),))
    d=ImageChops.difference(premult(a),premult(b))
    return {"extrema":d.getextrema(),"equal":all(x==(0,0) for x in d.getextrema())}
def prepare(root,source,inputs,out):
    assert sha(source)==SHA
    manifests=list(root.rglob("manifest.json"))
    assert len(manifests)==1
    m=json.loads(manifests[0].read_text())
    assert m["review_status"]=="NOT_APPROVED"
    parent=manifests[0].parent
    for name,h in m["files"].items():
        assert Path(name).name==name and sha(parent/name)==h
    ora=parent/"mage.ora"
    assert "mage.ora" in m["files"]
    # ORA is a second archive; inspect before decoding.
    extract(ora,inputs/"ora-expanded")
    (inputs/"mage.ora").write_bytes(ora.read_bytes())
    (inputs/"original.png").write_bytes(source.read_bytes())
    (inputs/"gemini-source.json").write_bytes((parent/"metadata.json").read_bytes())
    write(out/"provenance.json",{"source_sha256":SHA,"artifact_sha256":ZIP_SHA,"ora_sha256":sha(ora),"source_run":46416304254,"gemini_run":46387391387,"review_status":"NOT_APPROVED"})
def inspect(inputs,out):
    root=inputs/"ora-expanded"
    xml=ET.parse(root/"stack.xml").getroot()
    assert (int(xml.attrib["w"]),int(xml.attrib["h"]))==(595,663)
    layers=[]
    for layer in xml.findall("./stack/layer"):
        a=layer.attrib
        src=PurePosixPath(a["src"])
        assert not src.is_absolute() and ".." not in src.parts
        with Image.open(root/src) as im:
            im.load(); assert im.size==(595,663)
            layers.append({"name":a["name"],"source":a["src"],"x":int(a["x"]),"y":int(a["y"]),"opacity":float(a["opacity"]),"visibility":a["visibility"],"alpha_bbox":im.convert("RGBA").getchannel("A").getbbox(),"sha256":sha(root/src)})
    assert len(layers)==5 and {l["name"] for l in layers}=={"hair_left","hair_right","raised_hand","sleeve","base"}
    write(out/"layers.json",layers)
    base=Image.new("RGBA",(595,663))
    for l in reversed(layers):
        with Image.open(root/l["source"]) as im: base.alpha_composite(im.convert("RGBA"))
    with Image.open(inputs/"original.png") as original:
        comparison=diff(base,original)
    write(out/"ora-reconstruction.json",comparison)
    assert comparison["equal"], "ORA layer reconstruction differs from original"
def verify(inputs,out):
    native=out/"native"
    with Image.open(inputs/"original.png") as original:
        comparisons={}
        for name in ["before.png","after.png","reopened.png","format-psd.png","format-psb.png"]:
            with Image.open(native/name) as im:
                im.load(); comparisons[name]=diff(original,im)
    write(out/"roundtrip-comparison.json",comparisons)
    ops=json.loads((native/"operations.json").read_text())
    inspections=[x["result"] for x in ops if x["operation"]["name"]=="doc_inspect"]
    write(out/"native-layers.json",inspections)
    assert len(inspections)>=3
    assert all(x["equal"] for x in comparisons.values()),"Unexpected visible pixel difference"
    with Image.open(native/"edit-test.png") as edited, Image.open(native/"before.png") as before:
        assert not diff(edited,before)["equal"],"Independent test-layer edit did not change preview"
    write(out/"verification.json",{"status":"TECHNICAL_PASS","approval":"NOT_APPROVED","comparison":comparisons,"note":"Original and visible-region ORA only. Hidden anatomy, native mask fidelity and artistic animation quality not approved."})
if __name__=="__main__":
    mode=sys.argv[1]
    args=list(map(Path,sys.argv[2:]))
    if mode=="extract":
        assert sha(args[0])==ZIP_SHA
        extract(*args)
    elif mode=="prepare":prepare(*args)
    elif mode=="inspect":inspect(*args)
    elif mode=="verify":verify(*args)
    else:raise ValueError(mode)
