"""VectorCraft MCP job builder and independent elemental effect render."""
import hashlib, io, json, math, struct, sys, zlib
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops

COLORS={
 "fire":("#e96934","#ffd99a","#fff4ce"),
 "freeze":("#5fc9f7","#b6f2ff","#e7fbff"),
 "thunder":("#8b72f0","#b0bbff","#eff4ff")
}
SIZE=256
def write(p,v):p.write_text(json.dumps(v,indent=2,ensure_ascii=False)+"\n")
def point(r,a):
    return (128+r*math.cos(math.radians(a)),128+r*math.sin(math.radians(a)))
def path(points):
    return "M "+" L ".join(f"{x:.3f} {y:.3f}" for x,y in points)+" Z"
def arc(r,width,a,b):
    n=max(4,math.ceil((b-a)/5))
    angles=[a+(b-a)*i/n for i in range(n+1)]
    return path([point(r+width/2,x) for x in angles]+[point(r-width/2,x) for x in reversed(angles)])
def build(kind,p):
    primary,secondary,light=COLORS[kind]
    ops=[]
    def op(name,arguments):ops.append({"name":name,"arguments":arguments})
    def shape(name,d,fill):op("draw_path",{"name":name,"d":d,"fill":fill,"stroke":"none"})
    op("run_command",{"command":"file.new","params":{"width":SIZE,"height":SIZE}})
    # Segmented rings, not a single filled disc: preserve the character silhouette.
    for i in range(4):
        shape(f"outer-ring-{i}",arc(106,2.5,i*90+7,i*90+83),secondary)
        shape(f"inner-ring-{i}",arc(82,1.7,i*90+16,i*90+72),primary)
    for i in range(3):
        shape(f"focus-ring-{i}",arc(53,2,i*120+12,i*120+108),light)
    for i in range(6):
        a=i*60
        shape(f"rune-{i}",path([point(96,a-4),point(102,a),point(96,a+4),point(89,a)]),secondary)
    for i in range(4):
        a=i*90+45
        if kind=="fire":
            pts=[point(90,a-5),point(114,a-8),point(120,a),point(110,a+2),point(114,a+8),point(90,a+5)]
        elif kind=="freeze":
            pts=[point(90,a),point(108,a-5),point(122,a),point(108,a+5)]
        else:
            pts=[point(90,a-5),point(109,a-9),point(105,a),point(122,a+3),point(102,a+8),point(104,a+1)]
        shape(f"element-{i}",path(pts),light)
    op("inspect_document",{})
    op("save_file",{"path":"effects.vectorcraft"})
    op("export",{"path":"after.svg"})
    op("export",{"path":"after.png"})
    op("open_file",{"path":"effects.vectorcraft"})
    op("inspect_document",{})
    op("export",{"path":"reopened.png"})
    write(p,{"engine":"vectorcraft","public_test_fixture":True,"expected":["effects.vectorcraft","after.svg","after.png","reopened.png"],"operations":ops})
def full_frame_apng(path,frames,durations):
    """Use full-canvas SOURCE frames, including a genuinely transparent last frame."""
    def chunk(kind,data):
        return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data)&0xffffffff)
    def png_parts(im):
        buf=io.BytesIO();im.save(buf,format="PNG")
        data=buf.getvalue();pos=8;parts=[]
        while pos<len(data):
            n=struct.unpack_from(">I",data,pos)[0]
            parts.append((data[pos+4:pos+8],data[pos+8:pos+8+n]));pos+=12+n
        return parts
    seq=0;w,h=frames[0].size
    with path.open("wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR",png_parts(frames[0])[0][1]))
        f.write(chunk(b"acTL",struct.pack(">II",len(frames),0)))
        for i,(im,delay) in enumerate(zip(frames,durations)):
            f.write(chunk(b"fcTL",struct.pack(">IIIIIHHBB",seq,w,h,0,0,delay,1000,0,0)));seq+=1
            for kind,data in png_parts(im):
                if kind!=b"IDAT":continue
                if i==0:f.write(chunk(b"IDAT",data))
                else:f.write(chunk(b"fdAT",struct.pack(">I",seq)+data));seq+=1
        f.write(chunk(b"IEND",b""))

def render(kind,native,out):
    out.mkdir(parents=True,exist_ok=False)
    src=Image.open(native/"after.png").convert("RGBA");src.load()
    assert src.size==(SIZE,SIZE)
    alpha=src.getchannel("A")
    assert alpha.getextrema()[0]==0 and alpha.getextrema()[1]>0, "VectorCraft export must retain transparent background"
    assert sum(1 for v in alpha.getdata() if v)>200
    assert sum(1 for v in alpha.getdata() if v)<SIZE*SIZE*0.45, "VFX coverage too large"
    primary,secondary,light=COLORS[kind]
    from PIL import ImageColor
    p,s,l=[ImageColor.getrgb(x) for x in (primary,secondary,light)]
    frames=[];timing=[]
    for i in range(48):
        t=i/47
        if i in (0,47):strength=0.
        elif t<0.55:strength=(t/.55)**1.6
        else:strength=max(0.,(1-t)/.45)**1.7
        # Per-element timing. Short flash kept away from full-screen compositing.
        flash=math.exp(-((t-.61)/.045)**2)
        rot=(90 if kind=="thunder" else 64 if kind=="fire" else -48)*t
        ring=src.rotate(rot,resample=Image.Resampling.BICUBIC)
        factor=.73+.23*strength
        ring=ring.resize((round(SIZE*factor),round(SIZE*factor)),Image.Resampling.LANCZOS)
        ring.putalpha(ring.getchannel("A").point(lambda v:round(v*strength*.88)))
        layer=Image.new("RGBA",(SIZE,SIZE));layer.alpha_composite(ring,((SIZE-ring.width)//2,(SIZE-ring.height)//2))
        fx=Image.new("RGBA",layer.size);d=ImageDraw.Draw(fx)
        for j in range(18):
            a=(j*137.508+110*t)*(1 if kind!="freeze" else -1)
            radius=35+(j%6)*11+40*max(0,t-.55)
            x,y=point(radius,a);r=1+(j%3)
            a8=round(205*strength*(.45+.55*math.sin(j+t*9)**2))
            if kind=="freeze":
                d.polygon([(x-r,y),(x,y-r*2),(x+r,y),(x,y+r*2)],fill=(*s,a8))
            elif kind=="thunder":
                d.line([(x-r*2,y-r),(x,y),(x-r,y+r*2),(x+r*2,y+r)],fill=(*l,a8),width=1)
            else:
                d.ellipse((x-r,y-r,x+r,y+r),fill=(*p,a8))
        halo=Image.new("RGBA",layer.size);h=ImageDraw.Draw(halo)
        if 0<i<47:
            h.ellipse((112,112,144,144),fill=(*l,round(130*flash+45*strength)))
            halo=halo.filter(ImageFilter.GaussianBlur(7))
        layer.alpha_composite(halo);layer.alpha_composite(fx)
        if i in (0,47):layer=Image.new("RGBA",layer.size)
        frames.append(layer);timing.append({"frame":i,"strength":strength,"flash":flash if 0<i<47 else 0,"rotation":rot})
    durations=[42,42,41]*16
    full_frame_apng(out/"effect.png",frames,durations)
    with Image.open(out/"effect.png") as ap:
        assert ap.n_frames==48
        total=0
        for i in range(ap.n_frames):
            ap.seek(i);ap.load()
            assert ap.convert("RGBA").tobytes()==frames[i].tobytes(),f"APNG frame mismatch {i}"
            total+=ap.info["duration"]
        assert abs(total-2000)<1
        assert ap.convert("RGBA").getchannel("A").getextrema()[1]==0
        ap.seek(0);assert ap.convert("RGBA").getchannel("A").getextrema()[1]==0
    sheet=Image.new("RGBA",(SIZE*8,SIZE*6))
    for i,im in enumerate(frames):sheet.paste(im,((i%8)*SIZE,(i//8)*SIZE))
    sheet.save(out/"sheet.png")
    frames[28].save(out/"sample.png")
    preview=[]
    for f in frames[::2]:
        bg=Image.new("RGB",f.size,"#181721");bg.paste(f,mask=f.getchannel("A"));preview.append(bg)
    preview[0].save(out/"preview.gif",save_all=True,append_images=preview[1:],duration=83,loop=0)
    write(out/"timing.json",timing)
    write(out/"metadata.json",{"attribute":kind,"source":"VectorCraft native MCP export","source_png_sha256":hashlib.sha256((native/"after.png").read_bytes()).hexdigest(),"fps":24,"frame_samples":48,"duration_ms":sum(durations),"review_status":"NOT_APPROVED","separate_effect":True,"game_integration":"not yet tested","animation":"Pillow temporal composition of actual VectorCraft ring plus generated particles"})
if __name__=="__main__":
    if sys.argv[1]=="build":build(sys.argv[2],Path(sys.argv[3]))
    elif sys.argv[1]=="render":render(sys.argv[2],Path(sys.argv[3]),Path(sys.argv[4]))
    else:raise ValueError(sys.argv[1])
