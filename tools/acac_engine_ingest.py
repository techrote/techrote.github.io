"""ACAC exact graphical Workbench capture receipt verifier and staging tool."""
import argparse, hashlib, json, re, struct, zlib, sys, os
from pathlib import Path
from tempfile import NamedTemporaryFile

SCHEMA=1
VISUAL="workbench_graphical"
HEX64=re.compile(r"[0-9a-f]{64}")
HEX40=re.compile(r"[0-9a-f]{40}")
TOKEN=re.compile(r"[a-z0-9][a-z0-9._-]{0,127}")
PUBLIC_RENDERER=("source","tree","native_sha256","godot_sha256","capture_script_sha256","rendering_method")
PIN_RENDERER=PUBLIC_RENDERER+("rapier_sha256",)
PUBLIC_ROW=("mode","href","png_sha256","width","height","recipe","capture_key","renderer")
MAX_PLANE=64*1024*1024
MAX_PNG=32*1024*1024

def require(b,why):
    if not b: raise ValueError(why)

def obj_pairs(pairs):
    o={}
    for k,v in pairs:
        require(k not in o,f"duplicate JSON key {k}")
        o[k]=v
    return o

def no_nan(_):
    raise ValueError("non-JSON number")

def load(path):
    require(path.stat().st_size<=64*1024*1024,f"JSON too large: {path.name}")
    return json.loads(path.read_text("utf-8-sig"),object_pairs_hook=obj_pairs,parse_constant=no_nan)

def sha(b):return hashlib.sha256(b).hexdigest()

def canonical(o):
    return json.dumps(o,ensure_ascii=True,sort_keys=True,separators=(",",":"),allow_nan=False).encode("ascii")

def tok(s):return isinstance(s,str) and bool(TOKEN.fullmatch(s))
def is64(s):return isinstance(s,str) and bool(HEX64.fullmatch(s))
def is40(s):return isinstance(s,str) and bool(HEX40.fullmatch(s))

def relative(base,index,exists=True):
    require(isinstance(index,str) and 0<len(index)<=320 and not re.search(r"[\x00-\x1f\\:%?#]",index),"unsafe relative path")
    require(all(s not in ("",".","..") for s in index.split("/")),"unsafe relative path")
    dest=(base/index).resolve()
    require(base in dest.parents and (not exists or dest.is_file()),"missing or escaped file")
    return dest

def hash_file(path,expected,cap):
    require(is64(expected),"noncanonical SHA256")
    require(path.stat().st_size<=cap,"file exceeds size cap")
    b=path.read_bytes()
    require(sha(b)==expected,f"hash mismatch {path.name}")
    return b

def rect(v,maxw,maxh):
    # Existing Godot receipts may encode whole-valued floats; never round.
    require(isinstance(v,list) and len(v)==4 and all(type(i) in (int,float) and abs(i)<=65536 and int(i)==i for i in v),"rect requires four integers")
    x,y,w,h=list(map(int,v))
    require(x>=0 and y>=0 and w>0 and h>0 and x+w<=maxw and y+h<=maxh,"rectangle outside frame")
    return [x,y,w,h]

def png_size(raw):
    require(raw[:8]==b"\x89PNG\r\n\x1a\n","not a PNG")
    p=8; dims=None; idat=False; end=False
    while p+12<=len(raw):
        n=struct.unpack_from(">I",raw,p)[0]
        require(n<=MAX_PNG and p+12+n<=len(raw),"invalid PNG chunk length")
        tag=raw[p+4:p+8]; payload=raw[p+8:p+8+n]
        require(zlib.crc32(tag+payload)==struct.unpack_from(">I",raw,p+8+n)[0],"PNG chunk CRC mismatch")
        if p==8:
            require(tag==b"IHDR" and n==13,"invalid PNG IHDR")
            dims=struct.unpack_from(">II",payload)
            require(all(1<=z<=16384 for z in dims),"PNG dimensions outside limit")
        elif tag==b"IHDR":raise ValueError("duplicate PNG IHDR")
        if tag==b"IDAT":idat=idat or n>0
        p+=12+n
        if tag==b"IEND":
            require(n==0 and p==len(raw),"invalid IEND or trailing data");end=True;break
    require(dims and idat and end,"truncated PNG")
    return dims

def renderer(o,keys):
    require(isinstance(o,dict) and set(o)==set(keys),"unexpected renderer identity fields")
    require(is40(o["source"]) and is40(o["tree"]),"renderer source and tree need full Git identities")
    require(all(is64(o[k]) for k in keys if k.endswith("_sha256")),"bad renderer hash")
    require(o["rendering_method"] in ("gl_compatibility","forward_plus","mobile"),"unknown renderer profile")
    return {k:o[k] for k in keys}

def pins(path):
    o=load(path)
    require(o.get("schema_version")==SCHEMA and isinstance(o.get("renderers"),list) and o["renderers"],"missing renderer allowlist")
    return [renderer(r,PIN_RENDERER) for r in o["renderers"]]

def raster(base,o):
    w,h,enc=o.get("width"),o.get("height"),o.get("encoding")
    require(type(w)==type(h)==int and 1<=w<=8192 and 1<=h<=8192 and enc in ("u8","u16le"),"invalid material raster")
    b=hash_file(relative(base,o["path"]),o["sha256"],MAX_PLANE)
    require(len(b)==w*h*(1 if enc=="u8" else 2),"plane dimensions/stride mismatch")
    return w,h,enc,b

def baseline_bytes(data,enc):
    if enc=="u16le":return data
    b=bytearray(len(data)*2); b[::2]=data
    return bytes(b)

def asset_ids(paths):
    out=set()
    for p in paths:
      o=load(p); seq=o if isinstance(o,list) else o["entries"]
      require(isinstance(seq,list),"asset index must have entries array")
      for r in seq:
        k=r.get("asset_id",r.get("id"))
        if tok(k):out.add(k)
    return out

def make(base,entry,approved):
    k=entry["asset_id"]; require(tok(k),"invalid stable asset ID")
    r=renderer(entry["renderer"],PIN_RENDERER)
    require(r in approved,"renderer not pinned in trusted allowlist")
    recipe=entry["recipe"]
    require(tok(recipe["id"]),"invalid recipe ID")
    definition=hash_file(relative(base,recipe["definition_path"]),recipe["definition_sha256"],2*1024*1024)
    settings=hash_file(relative(base,recipe["settings_path"]),recipe["settings_sha256"],2*1024*1024)
    w,h,enc,source=raster(base,entry["source_plane"])
    bw,bh,benc,board=raster(base,entry["board"])
    image=hash_file(relative(base,entry["png"]["path"]),entry["png"]["sha256"],MAX_PNG)
    width,height=png_size(image)
    source_png=entry.get("source_preview_sha256")
    require(is64(source_png) and source_png!=entry["png"]["sha256"],"source preview is missing or substituted for engine capture")
    f=relative(base,entry["receipt"]["path"])
    hash_file(f,entry["receipt"]["sha256"],8*1024*1024)
    receipt=load(f)
    # A validated, independently supplied graphical attestation is required.
    # Legacy receipts without a graphical witness are not auto-admitted.
    witness=entry["witness"]
    require(witness.get("mode")==VISUAL and witness.get("profile_isolated") is True and witness.get("paused_named_load") is True,"not an isolated graphical Workbench named load")
    require(witness.get("display_backend") in ("Windows","X11","Wayland","macOS"),"headless or unknown window system")
    require(isinstance(receipt.get("renderer"),str) and bool(receipt["renderer"].strip()) and "headless" not in receipt["renderer"].lower(),"not a named graphical video adapter")
    # The renderer/CLI/driver must have been bound by the capture runner.
    runtime_log=witness["log"]
    rb=hash_file(relative(base,runtime_log["path"]),runtime_log["sha256"],8*1024*1024)
    log=rb.decode("utf-8",errors="replace")
    marker=witness["marker"]
    require(isinstance(marker,str) and re.fullmatch(r"[A-Z][A-Z0-9_]{5,63}",marker),"invalid graphical completion marker")
    lines=[x[len(marker)+1:] for x in log.splitlines() if x.startswith(marker+" ")]
    require(len(lines)==1,"matching engine completion marker absent or ambiguous")
    logged=json.loads(lines[0],object_pairs_hook=obj_pairs,parse_constant=no_nan)
    recorded=logged if isinstance(logged,list) else logged.get("cases",[])
    require(isinstance(recorded,list),"completion marker lacks case rows")
    matches=[x for x in receipt["cases"] if x.get("case")==entry["receipt"]["case"]]
    require(len(matches)==1,"capture case missing or ambiguous")
    row=matches[0]
    require([x for x in recorded if x.get("case")==row["case"]]==[row],"sidecar receipt not present in actual completion log")
    require(row["png_sha256"]==entry["png"]["sha256"],"frame does not match graphical receipt")
    require(row["admitted_baseline_sha256"]==sha(baseline_bytes(board,benc)),"receipt lacks admitted native board parity")
    require(width==int(row["capture_rect"][2]) and height==int(row["capture_rect"][3]),"PNG does not match actual screen crop")
    dw,dh=witness["framebuffer_size"]
    require(type(dw)==type(dh)==int and min(dw,dh)>0,"invalid framebuffer")
    crop=rect(row["capture_rect"],dw,dh)
    camera=rect(row["camera_rect"],bw,bh)
    key=sha(canonical({
        "schema_version":SCHEMA,"source":[w,h,enc,sha(source)],"board":[bw,bh,benc,sha(board)],
        "recipe":[recipe["id"],sha(definition),sha(settings)],"camera_rect":camera,"capture_rect":crop,
        "framebuffer_size":[dw,dh],"renderer":r,"display_backend":witness["display_backend"],
        "capture_environment_id":witness["capture_environment_id"],
    }))
    require(tok(witness["capture_environment_id"]),"capture environment needs a non-personal stable profile ID")
    digest=entry["png"]["sha256"]
    href=f"engine/{key}/{digest}.png"
    return k,{"mode":VISUAL,"href":href,"png_sha256":digest,"width":width,"height":height,"recipe":recipe["id"],"capture_key":key,"renderer":{p:r[p] for p in PUBLIC_RENDERER}},image

def verify_public(acac,doc,allowed,known):
    require(doc.get("schema_version")==SCHEMA and set(doc)=={"schema_version","entries"} and isinstance(doc["entries"],dict),"unsupported public capture index")
    for k,row in doc["entries"].items():
        require(tok(k) and (known is None or k in known),f"unknown gallery ID {k}")
        require(set(row)==set(PUBLIC_ROW) and row["mode"]==VISUAL,f"invalid evidence mode for {k}")
        require(tok(row["recipe"]) and is64(row["capture_key"]) and is64(row["png_sha256"]),f"missing recipe/hash for {k}")
        expected=f'engine/{row["capture_key"]}/{row["png_sha256"]}.png'
        require(row["href"]==expected,f"not a content-addressed engine path for {k}")
        r=renderer(row["renderer"],PUBLIC_RENDERER)
        require(any(all(p[k]==r[k] for k in PUBLIC_RENDERER) for p in allowed),f"unpinned public renderer for {k}")
        b=hash_file(relative(acac,expected),row["png_sha256"],MAX_PNG)
        require(type(row["width"])==type(row["height"])==int and png_size(b)==(row["width"],row["height"]),f"PNG dimensions differ for {k}")
    return len(doc["entries"])

def safe_write(path,b):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.exists():
        require(path.read_bytes()==b,f"immutable output already exists: {path.name}")
        return
    with path.open("xb") as f:f.write(b)

def _ingest_owned(private,acac,approved,known,verify_only=False):
    p=load(private)
    require(p.get("schema_version")==SCHEMA and isinstance(p.get("entries"),list),"unsupported private packet")
    path=acac/"engine-captures.json"
    doc=load(path) if path.is_file() else {"schema_version":SCHEMA,"entries":{}}
    verify_public(acac,doc,approved,known)
    seen=set(); additions={}
    for e in p["entries"]:
        k,row,b=make(private.parent,e,approved)
        require(k in known and k not in seen,f"unknown or repeated stable asset {k}")
        seen.add(k)
        if k in doc["entries"]:
            require(row==doc["entries"][k],f"refusing to replace existing capture pointer {k}; review/supersede separately")
        else:additions[k]=(row,b)
    if verify_only:return len(additions),len(seen)
    # Every case is checked before output. Final manifest uses an atomic swap.
    # A failed/cancelled build may leave unreferenced content-addressed images.
    for k,(row,b) in additions.items():
        addr=relative(acac,row["href"],False)
        safe_write(addr,b)
        doc["entries"][k]=row
    verify_public(acac,doc,approved,known)
    if not additions:return 0,len(seen)
    stale=load(path) if path.is_file() else {"schema_version":SCHEMA,"entries":{}}
    for k in additions:require(k not in stale["entries"],"concurrent writer; clean scratch and rerun")
    require(set(doc["entries"])-set(additions)==set(stale["entries"]),"concurrent writer changed prior index")
    require(all(doc["entries"][k]==v for k,v in stale["entries"].items()),"concurrent writer changed prior metadata")
    if not acac.exists():acac.mkdir(parents=True)
    tmp=None
    try:
        with NamedTemporaryFile("wb",dir=acac,prefix=".engine-captures.",suffix=".tmp",delete=False) as f:
            tmp=Path(f.name);f.write(json.dumps(doc,ensure_ascii=True,sort_keys=True,indent=2).encode("utf8")+b"\n")
        os.replace(tmp,path)
    finally:
        if tmp is not None and tmp.exists():tmp.unlink()
    return len(additions),len(seen)

def ingest(private,acac,approved,known,verify_only=False):
    if verify_only:return _ingest_owned(private,acac,approved,known,True)
    require(acac.is_dir() and not acac.is_symlink(),"provide an existing isolated ACAC staging directory")
    lock=acac/".engine-capture-ingest.lock"
    # A stale lock after OS-level termination requires explicit inspection.
    with lock.open("xb") as f:f.write(str(os.getpid()).encode("ascii"))
    try:return _ingest_owned(private,acac,approved,known,False)
    finally:lock.unlink()

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("mode",choices=("check","ingest","plan"))
    ap.add_argument("--acac",type=Path,required=True)
    ap.add_argument("--pins",type=Path,required=True)
    ap.add_argument("--asset-index",type=Path,action="append",required=True)
    ap.add_argument("--private",type=Path)
    args=ap.parse_args()
    acac=args.acac.resolve(); approved=pins(args.pins); known=asset_ids(args.asset_index)
    require(known,"no known gallery IDs")
    if args.mode=="check":
        manifest=acac/"engine-captures.json"
        if not manifest.exists():
            print("SKIP: no engine capture manifest; source previews are not engine evidence")
            return
        n=verify_public(acac,load(manifest),approved,known)
        print(f"PASS: {n} indexed engine captures match stored hashes, paths and renderer pins")
    else:
        require(args.private is not None,"--private is required")
        n,k=ingest(args.private.resolve(),acac,approved,known,args.mode=="plan")
        print(f"PASS: {k} authenticated candidate records, {n} {'ready to stage' if args.mode=='plan' else 'staged'}")

if __name__=="__main__":
    try:main()
    except (OSError,ValueError,KeyError,TypeError,IndexError,struct.error) as e:
        print(f"FAIL: {e}",file=sys.stderr)
        sys.exit(2)
