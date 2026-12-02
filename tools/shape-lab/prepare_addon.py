"""Official package archive validation/extraction (never executes third-party code)."""
import sys,zipfile,pathlib,stat,hashlib,json,shutil
mode=sys.argv[1]
root=pathlib.Path("sandbox")
def safe_extract(archive,dest,strip=False):
    with zipfile.ZipFile(archive) as z:
        entries=z.infolist()
        assert 0<len(entries)<20000
        assert sum(x.file_size for x in entries)<400_000_000
        assert z.testzip() is None
        roots={pathlib.PurePosixPath(x.filename).parts[0] for x in entries}
        if strip: assert len(roots)==1
        seen=set()
        for i in entries:
            p=pathlib.PurePosixPath(i.filename)
            assert not p.is_absolute() and ".." not in p.parts and "\\" not in i.filename
            assert stat.S_IFMT(i.external_attr>>16) in (0,stat.S_IFDIR,stat.S_IFREG)
            parts=p.parts[1:] if strip else p.parts
            if not parts:continue
            dst=dest.joinpath(*parts)
            assert dst not in seen;seen.add(dst)
            if i.is_dir():dst.mkdir(parents=True,exist_ok=True);continue
            dst.parent.mkdir(parents=True,exist_ok=True)
            with z.open(i) as a,dst.open("xb") as b:shutil.copyfileobj(a,b)
if mode=="extract":
    kind=sys.argv[2];expected=sys.argv[3]
    archive=root/"archive.zip";data=archive.read_bytes()
    assert 0<len(data)<100_000_000
    digest=hashlib.sha256(data).hexdigest()
    if expected!="none":assert digest==expected
    with zipfile.ZipFile(archive) as z:
        top={pathlib.PurePosixPath(x.filename).parts[0] for x in z.infolist()}
        # Release archives may have root files; codeload archives have one enclosing folder.
        strip=len(top)==1
    safe_extract(archive,root/"input"/"package",strip)
    (root/"output"/"source.json").write_text(json.dumps({"tool":kind,"archive_sha256":digest,"source_url":sys.argv[4],"expected_sha256":expected},indent=2))
elif mode=="wheel":
    # Only the official packaged matching Linux binary wheels, no pip/network.
    version=sys.argv[2]
    wheels=list((root/"input"/"package").rglob("slvs-*cp"+version+"*manylinux*x86_64.whl"))
    assert len(wheels)==1,[str(x) for x in wheels]
    safe_extract(wheels[0],root/"input"/"wheel")
else:raise ValueError(mode)
