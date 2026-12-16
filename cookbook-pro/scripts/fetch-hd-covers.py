"""Fetch only explicitly selected licensed photographs; do not upscale."""
from pathlib import Path
from io import BytesIO
import hashlib, json, urllib.parse, urllib.request, time
from PIL import Image, ImageOps
root=Path(__file__).resolve().parent.parent
src=json.loads((root/"scripts/hd-cover-sources.json").read_text())
out=root/"public/recipe-covers-hd"
out.mkdir(parents=True,exist_ok=True)
pending={}
for key,info in src.items():
    name=info["file"].replace(" ","_")
    h=hashlib.md5(name.encode("utf-8")).hexdigest()
    url="https://upload.wikimedia.org/wikipedia/commons/"+h[0]+"/"+h[:2]+"/"+urllib.parse.quote(name)
    req=urllib.request.Request(url,headers={"User-Agent":"CookBookProCoverImporter/1.0 (https://github.com/Beajom/picture; licensed reference photographs)"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req,timeout=35) as response:
                if urllib.parse.urlparse(response.geturl()).hostname!="upload.wikimedia.org": raise ValueError("Unexpected host")
                data=response.read(20_000_001)
            if len(data)>20_000_000: raise ValueError("Source too large")
            break
        except Exception:
            if attempt==2: raise
            time.sleep(3*(attempt+1))
    with Image.open(BytesIO(data)) as original:
        im=ImageOps.exif_transpose(original).convert("RGB")
        im.thumbnail((1200,1200),Image.Resampling.LANCZOS)
        if min(im.size)<600 or max(im.size)<900: raise ValueError(f"{key}: source too small {im.size}")
        buf=BytesIO()
        im.save(buf,"WEBP",quality=88,method=6)
        if len(buf.getvalue())>500_000:
            buf=BytesIO()
            im.save(buf,"WEBP",quality=82,method=6)
        if len(buf.getvalue())>500_000: raise ValueError("Oversized cover")
        pending[key]=buf.getvalue()
        print(f"{key}: {im.width}x{im.height}, {len(pending[key])} bytes")
    time.sleep(1)
for key,data in pending.items(): (out/(key+".webp")).write_bytes(data)
print("Prepared",len(pending),"HD covers; original thumbnails preserved.")
