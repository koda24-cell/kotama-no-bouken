"""Mage V2: visible-region rig and single-source inverse deformation.
No generative hidden anatomy, no whole-portrait overlay, no runtime integration.
"""
import hashlib, io, json, math, sys, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

SOURCE=Path("assets/characters/イラスト131.png")
SHA="72951500683f06d83da90f2a4d4406c0bab9566c673633f93364e5397d4e279c"
W,H=595,663
FPS,N=24,48
# Visible regions, estimated from the actual original, not hidden anatomical layers.
PARTS={
 "hair_left":{"parent":"body","pivot":[166,277],"poly":[[150,250],[183,263],[178,338],[163,404],[142,464],[149,487],[181,510],[174,526],[133,521],[119,493],[118,454],[142,356]],"amplitude":2.8,"delay":0.065},
 "hair_right":{"parent":"body","pivot":[318,269],"poly":[[299,254],[333,255],[343,325],[345,393],[365,456],[361,500],[342,524],[310,522],[327,489],[328,455],[316,395],[305,332]],"amplitude":-2.4,"delay":0.085},
 "forearm":{"parent":"body","pivot":[480,362],"poly":[[400,314],[423,320],[464,337],[485,351],[480,399],[451,395],[418,367],[399,345]],"amplitude":1.8,"delay":0.0},
 "raised_hand":{"parent":"forearm","pivot":[401,329],"poly":[[343,221],[352,179],[375,146],[391,159],[414,208],[420,250],[409,289],[418,326],[402,345],[366,337],[343,301]],"amplitude":2.1,"delay":0.02},
 "sleeve":{"parent":"body","pivot":[482,354],"poly":[[478,345],[510,345],[550,389],[581,409],[560,438],[579,477],[555,515],[520,504],[483,467]],"amplitude":-2.6,"delay":0.10},
 "ribbon":{"parent":"body","pivot":[244,331],"poly":[[222,344],[264,346],[285,414],[280,458],[256,459],[244,402],[234,458],[205,453],[219,410]],"amplitude":1.0,"delay":0.12}
}
Y,X=np.mgrid[0:H,0:W].astype(np.float32)
def write(p,d): p.write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n")
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def png(im):
    s=io.BytesIO(); im.save(s,format="PNG");return s.getvalue()
def mask(poly):
    m=Image.new("L",(W,H));ImageDraw.Draw(m).polygon([tuple(p) for p in poly],fill=255);return m
def envelope(t,delay):
    t=min(1.,max(0.,t-delay))
    return math.sin(math.pi*t)**2
def signals(t,delay):
    q=max(0.,min(1.,t-delay))
    return envelope(t,delay)*(0.68*math.sin(2*math.pi*q)+0.55*math.sin(math.pi*q))
def export_layers(im,out):
    remaining=Image.new("L",(W,H),255); layers=[]
    for name,spec in PARTS.items():
        m=ImageChops.multiply(mask(spec["poly"]),remaining)
        remaining=ImageChops.subtract(remaining,m)
        part=im.copy();part.putalpha(ImageChops.multiply(im.getchannel("A"),m));part.save(out/(name+".png"));layers.append((name,part))
    base=im.copy();base.putalpha(ImageChops.multiply(im.getchannel("A"),remaining));base.save(out/"base.png");layers.append(("base",base))
    rebuilt=Image.new("RGBA",im.size)
    for _,part in reversed(layers):rebuilt.alpha_composite(part)
    assert np.array_equal(np.asarray(rebuilt)[np.asarray(im)[:,:,3]>0],np.asarray(im)[np.asarray(im)[:,:,3]>0])
    stack=ET.Element("image",w=str(W),h=str(H),name="Mage V2 visible regions")
    group=ET.SubElement(stack,"stack")
    with zipfile.ZipFile(out/"mage.ora","w") as z:
        z.writestr("mimetype","image/openraster",compress_type=zipfile.ZIP_STORED)
        for name,part in layers:
            path="data/"+name+".png"
            ET.SubElement(group,"layer",name=name,src=path,x="0",y="0",opacity="1.0",visibility="visible",**{"composite-op":"svg:src-over"})
            z.writestr(path,png(part))
        z.writestr("stack.xml",ET.tostring(stack,encoding="utf-8"));z.writestr("mergedimage.png",png(im))
    return [{"name":n,"alpha_bbox":p.getchannel("A").getbbox(),"sha256":digest(out/(n+".png"))} for n,p in layers]
def rotation_inverse(x,y,pivot,angle):
    a=math.radians(-angle); c,s=math.cos(a),math.sin(a); px,py=pivot
    return c*(x-px)-s*(y-py)+px,s*(x-px)+c*(y-py)+py
def render(src,weights,t,amplitude,gemini):
    if t in (0.,1.):return src.copy(),{k:0. for k in PARTS}
    angles={k:amplitude*v["amplitude"]*signals(t,v["delay"]) for k,v in PARTS.items()}
    # Follow the original Gemini timing via its validated scalar glow, not executable AI output.
    angles["forearm"]+=amplitude*0.65*gemini
    angles["raised_hand"]+=amplitude*0.65*gemini
    dx=np.zeros_like(X);dy=np.zeros_like(Y);total=np.zeros_like(X)
    for name,spec in PARTS.items():
        sx,sy=X,Y
        if spec["parent"] in PARTS:
            parent=PARTS[spec["parent"]]
            sx,sy=rotation_inverse(sx,sy,parent["pivot"],angles[spec["parent"]])
        sx,sy=rotation_inverse(sx,sy,spec["pivot"],angles[name])
        w=weights[name]
        dx+=(sx-X)*w;dy+=(sy-Y)*w;total+=w
    # Only sample the original once. Blended inverse mappings avoid duplicate source contours.
    scale=np.maximum(total,1.)
    sx=np.clip(X+dx/scale,0,W-1);sy=np.clip(Y+dy/scale,0,H-1)
    x0=np.floor(sx).astype(np.int32);y0=np.floor(sy).astype(np.int32)
    x1=np.minimum(x0+1,W-1);y1=np.minimum(y0+1,H-1)
    ax=(sx-x0)[...,None];ay=(sy-y0)[...,None]
    p=src.astype(np.float32)/255.;p[:,:,:3]*=p[:,:,3:4]
    v=(p[y0,x0]*(1-ax)*(1-ay)+p[y0,x1]*ax*(1-ay)+p[y1,x0]*(1-ax)*ay+p[y1,x1]*ax*ay)
    rgb=np.divide(v[:,:,:3],v[:,:,3:4],out=np.zeros_like(v[:,:,:3]),where=v[:,:,3:4]>1e-7)
    dst=np.rint(np.clip(np.concatenate([rgb,v[:,:,3:4]],axis=2),0,1)*255).astype(np.uint8)
    stationary=(np.abs(dx)+np.abs(dy))<1e-5
    dst[stationary]=src[stationary]
    return dst,angles
def main(mode,motion_path,out):
    assert digest(SOURCE)==SHA
    assert mode in {"conservative","expressive"}
    original=Image.open(SOURCE).convert("RGBA");assert original.size==(W,H)
    src=np.asarray(original)
    motion=json.loads(motion_path.read_text());assert motion["source_sha256"]==SHA and len(motion["frames"])==24
    glow=np.array([float(x["glow"]) for x in motion["frames"]]);assert np.isfinite(glow).all() and ((glow>=0)&(glow<=1)).all() and glow[0]==glow[-1]==0
    out.mkdir(parents=True,exist_ok=False)
    original.save(out/"original.png")
    write(out/"layers.json",export_layers(original,out))
    protect=Image.new("L",(W,H));ImageDraw.Draw(protect).polygon([(166,155),(310,153),(315,252),(269,279),(208,277),(170,252)],fill=255)
    face=np.asarray(protect)>0
    allowed=1-np.asarray(protect.filter(ImageFilter.GaussianBlur(7)),dtype=np.float32)/255
    allowed[face]=0
    weights={k:np.asarray(mask(v["poly"]).filter(ImageFilter.GaussianBlur(7)),dtype=np.float32)/255*allowed for k,v in PARTS.items()}
    interior=np.asarray(original.getchannel("A").filter(ImageFilter.MinFilter(17)))>=245
    history=[];chosen=None;amplitude=1.0 if mode=="conservative" else 1.65
    for attempt in range(4):
        frames=[];keys=[];max_holes=0;max_face=0
        for i in range(N):
            t=i/(N-1);g=float(np.interp(t,np.linspace(0,1,24),glow))
            dst,angles=render(src,weights,t,amplitude,g)
            max_holes=max(max_holes,int(np.count_nonzero(interior&(dst[:,:,3]<220))))
            max_face=max(max_face,int(np.count_nonzero(np.any(dst[face]!=src[face],axis=1))))
            canvas=Image.new("RGBA",(W+80,H+80));canvas.alpha_composite(Image.fromarray(dst),(40,40));frames.append(canvas)
            keys.append({"frame":i,"time_seconds":i/FPS,"angles":angles,"gemini_glow":g,"phase":"chant" if i<19 else "cast" if i<32 else "recovery"})
        history.append({"attempt":attempt,"amplitude":amplitude,"interior_alpha_loss_pixels":max_holes,"protected_face_changed_pixels":max_face})
        if max_holes==0 and max_face==0:
            chosen=(frames,keys);break
        amplitude*=0.65
    write(out/"quality.json",{"history":history,"passed":chosen is not None,"review_status":"NOT_APPROVED","limitations":["technical metric only","visible region warp; hidden anatomy not reconstructed","no claim of artistic quality or native skeletal deform"]})
    if chosen is None:raise RuntimeError("No technically acceptable bounded warp")
    frames,keys=chosen
    assert frames[0].tobytes()==frames[-1].tobytes()
    assert len({hashlib.sha256(f.tobytes()).hexdigest() for f in frames})>=12
    durations=[42,42,41]*16
    frames[0].save(out/"cast.png",save_all=True,append_images=frames[1:],duration=durations,loop=0,disposal=1,blend=0)
    with Image.open(out/"cast.png") as im:
        assert 12<=im.n_frames<=N
        apng_frames=im.n_frames; apng_duration=0
        for i in range(im.n_frames):
            im.seek(i);im.load();apng_duration+=im.info.get('duration',0)
        assert abs(apng_duration-sum(durations))<2
    frames[0].save(out/"cast.webp",save_all=True,append_images=frames[1:],duration=durations,loop=0,lossless=True,method=4)
    with Image.open(out/"cast.webp") as im:
        assert im.n_frames>=12
        webp_frames=im.n_frames
        for i in range(im.n_frames):im.seek(i);im.load()
    sheet=Image.new("RGBA",(frames[0].width*8,frames[0].height*6))
    with zipfile.ZipFile(out/"frames.zip","w",compression=zipfile.ZIP_STORED) as z:
        for i,f in enumerate(frames):
            z.writestr(f"frame-{i:03}.png",png(f));sheet.paste(f,((i%8)*f.width,(i//8)*f.height))
    sheet.save(out/"sheet.png")
    review=Image.new("RGB",(4*338,2*372),"#20202b")
    for j,i in enumerate([0,7,14,21,28,35,42,47]):
        f=frames[i].resize((338,372),Image.Resampling.LANCZOS);review.paste(f,((j%4)*338,(j//4)*372),f)
    review.save(out/"contact.png")
    gifs=[]
    for f in frames[::2]:
        thumb=f.resize((338,372),Image.Resampling.LANCZOS);bg=Image.new("RGB",thumb.size,"#20202b");bg.paste(thumb,mask=thumb.getchannel("A"));gifs.append(bg)
    gifs[0].save(out/"preview.gif",save_all=True,append_images=gifs[1:],duration=83,loop=0)
    write(out/"rig.json",{"body":{"parent":None},"parts":PARTS,"method":"single-source weighted inverse warp","selected_amplitude":amplitude})
    write(out/"keyframes.json",keys)
    write(out/"metadata.json",{"source_sha256":SHA,"gemini_motion_source_sha256":digest(motion_path),"gemini_run":46387391387,"candidate":mode,"fps":FPS,"frames":N,"duration_ms":sum(durations),"apng_encoded_frames":apng_frames,"webp_encoded_frames":webp_frames,"review_status":"NOT_APPROVED","effects":"none; original illustrated light remains","hidden_anatomy":"not generated","author":"GPT with verified Gemini timing"})
if __name__=="__main__":main(sys.argv[1],Path(sys.argv[2]),Path(sys.argv[3]))
