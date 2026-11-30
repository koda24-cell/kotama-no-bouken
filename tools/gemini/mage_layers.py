"""Conservative portrait-layer motion prototype, preserving the original PNG."""
import hashlib,json,math,os,zipfile
from pathlib import Path
from PIL import Image,ImageDraw,ImageChops
ROOT=Path("mage-review")
SOURCE=Path("assets/characters/イラスト131.png")
SHA="72951500683f06d83da90f2a4d4406c0bab9566c673633f93364e5397d4e279c"
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    assert digest(SOURCE)==SHA
    im=Image.open(SOURCE).convert("RGBA")
    assert im.size==(595,663)
    ROOT.mkdir(exist_ok=True)
    # Hand-defined conservative polygons based on the actual original.
    # These are visible-region masks, not reconstructed hidden anatomy.
    regions={
      "hair_left":([(149,280),(179,272),(176,343),(161,398),(135,453),(143,488),(170,508),(167,523),(127,510),(118,478),(125,430),(145,366)],(166,283)),
      "hair_right":([(303,274),(331,270),(344,330),(345,393),(363,458),(358,502),(337,518),(321,507),(334,476),(323,419),(310,355)],(320,283)),
      "raised_hand":([(339,225),(350,159),(374,146),(395,159),(414,213),(418,249),(405,281),(419,323),(401,345),(365,337),(343,304)],(395,327)),
      "sleeve":([(478,345),(511,350),(550,389),(576,414),(558,438),(574,477),(555,510),(519,502),(488,466)],(482,354))
    }
    remaining=Image.new("L",im.size,255)
    layers=[]
    for name,(poly,pivot) in regions.items():
        mask=Image.new("L",im.size);ImageDraw.Draw(mask).polygon(poly,fill=255)
        mask=ImageChops.multiply(mask,remaining)
        remaining=ImageChops.subtract(remaining,mask)
        layer=im.copy();layer.putalpha(ImageChops.multiply(im.getchannel("A"),mask))
        layer.save(ROOT/(name+".png"));layers.append((name,layer,mask,pivot))
    base=im.copy();base.putalpha(ImageChops.multiply(im.getchannel("A"),remaining));base.save(ROOT/"base.png")
    # OpenRaster is editable, with full source reconstruction in the rest pose.
    import xml.etree.ElementTree as ET,io
    def pngbytes(img):
        b=io.BytesIO();img.save(b,format="PNG");return b.getvalue()
    stack=ET.Element("image",w="595",h="663",name="Mage visible parts")
    group=ET.SubElement(stack,"stack")
    with zipfile.ZipFile(ROOT/"mage.ora","w") as z:
        z.writestr("mimetype","image/openraster",compress_type=zipfile.ZIP_STORED)
        for name,layer in [(x[0],x[1]) for x in layers]+[("base",base)]:
            p="data/"+name+".png"
            ET.SubElement(group,"layer",name=name,src=p,x="0",y="0",opacity="1.0",visibility="visible",**{"composite-op":"svg:src-over"})
            z.writestr(p,pngbytes(layer))
        z.writestr("stack.xml",ET.tostring(stack,encoding="utf-8"))
        z.writestr("mergedimage.png",pngbytes(im))
    frames=[];timing=[]
    # Use Gemini's verified motion plan for the phase/glow, local rig amplitudes are GPT authored.
    motion=json.loads(Path("tools/gemini/mage_motion_source.json").read_text())
    assert motion["source_sha256"]==SHA and len(motion["frames"])==24
    for i,f in enumerate(motion["frames"]):
        t=i/23; envelope=math.sin(math.pi*t)**2; pulse=math.sin(2*math.pi*t)*envelope
        angles=[1.4*pulse,-1.1*pulse,1.5*envelope,-1.0*pulse]
        # Retain the original underneath. Small overlays avoid transparent holes; overlapping contours may remain.
        actor=im.copy()
        for (_,layer,mask,pivot),angle in zip(layers,angles):
            actor.alpha_composite(layer.rotate(angle,center=pivot,resample=Image.Resampling.BICUBIC))
        glow=float(f["glow"]);assert 0<=glow<=1
        fx=Image.new("RGBA",im.size);d=ImageDraw.Draw(fx)
        for j in range(4):
            rad=29+j*9
            d.arc((372-rad,255-rad,372+rad,255+rad),start=i*11+j*35,end=i*11+j*35+110,fill=(255,220,130,round(170*glow)),width=2)
        actor.alpha_composite(fx)
        canvas=Image.new("RGBA",(675,743));canvas.alpha_composite(actor,(40,40))
        frames.append(canvas);timing.append({"frame":i,"angles":dict(zip(regions,angles)),"glow":glow})
    durations=[83,83,84]*8
    frames[0].save(ROOT/"cast.png",save_all=True,append_images=frames[1:],duration=durations,loop=0,disposal=1,blend=0)
    with Image.open(ROOT/"cast.png") as ap:
        assert ap.n_frames==24
        for i in range(24):ap.seek(i);ap.load()
    sheet=Image.new("RGBA",(675*6,743*4))
    for i,fr in enumerate(frames):sheet.paste(fr,((i%6)*675,(i//6)*743))
    sheet.save(ROOT/"sheet.png");frames[12].save(ROOT/"sample.png")
    assert len({hashlib.sha256(fr.tobytes()).hexdigest() for fr in frames})>=12
    (ROOT/"metadata.json").write_text(json.dumps({"source":str(SOURCE),"source_sha256":SHA,"source_motion":"Gemini run 46387391387","fps":12,"frames":24,"duration_ms":2000,"review_status":"NOT_APPROVED","method":"visible-region overlays; no hidden anatomy repair","pivots":{k:v[1] for k,v in regions.items()},"timing":timing},indent=2))
if __name__=="__main__":main()
