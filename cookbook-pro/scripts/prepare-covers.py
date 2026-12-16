"""Reject release if a cover is missing or too small."""
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
IDS=["tofu","tomato","potato","greens","mapo","pork-pepper","chicken","wings","pork","soup"]
def dimensions(data):
    if len(data)<30 or data[:4]!=b"RIFF" or data[8:12]!=b"WEBP" or int.from_bytes(data[4:8],"little")+8!=len(data):
        raise ValueError("Invalid WebP")
    p=12
    while p+8<=len(data):
        kind=data[p:p+4]; size=int.from_bytes(data[p+4:p+8],"little"); v=data[p+8:p+8+size]
        if kind==b"VP8X" and len(v)>=10:
            return int.from_bytes(v[4:7],"little")+1,int.from_bytes(v[7:10],"little")+1
        if kind==b"VP8 " and len(v)>=10 and v[3:6]==b"\x9d\x01\x2a":
            return int.from_bytes(v[6:8],"little")&0x3fff,int.from_bytes(v[8:10],"little")&0x3fff
        if kind==b"VP8L" and len(v)>=5 and v[0]==0x2f:
            x=int.from_bytes(v[1:5],"little")
            return (x&0x3fff)+1,((x>>14)&0x3fff)+1
        p+=8+size+(size%2)
    raise ValueError("No valid dimensions")
for key in IDS:
    data=(ROOT/"public"/"recipe-covers-hd"/(key+".webp")).read_bytes()
    w,h=dimensions(data)
    if min(w,h)<600 or max(w,h)<900 or len(data)>500_000: raise ValueError(f"{key}: {w}x{h} is not acceptable")
    print(f"{key}: {w}x{h}, {len(data)} bytes")
print("All ten HD covers verified.")
