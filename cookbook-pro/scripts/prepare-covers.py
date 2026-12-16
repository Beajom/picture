"""Unpack the separately supplied, generated recipe cover archive safely."""
from pathlib import Path
import zipfile
import sys

ROOT = Path(__file__).resolve().parent.parent
ARCHIVE = ROOT / "CookBook-Pro-10-covers-web.zip"
IDS = ["tofu","tomato","potato","greens","mapo","pork-pepper","chicken","wings","pork","soup"]
EXPECTED = {name + ".webp" for name in IDS}
DEST = ROOT / "public" / "recipe-covers"
if not ARCHIVE.is_file():
    sys.exit("Cover archive missing; upload CookBook-Pro-10-covers-web.zip to cookbook-pro/")
with zipfile.ZipFile(ARCHIVE) as archive:
    infos = archive.infolist()
    if len(infos) != len(EXPECTED) or {x.filename for x in infos} != EXPECTED:
        sys.exit("Cover archive must contain exactly the ten named WebP files")
    checked = {}
    for item in infos:
        if item.file_size < 16 or item.file_size > 500_000:
            sys.exit("Unexpected image size: " + item.filename)
        data = archive.read(item)
        if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
            sys.exit("Invalid WebP: " + item.filename)
        checked[item.filename] = data
DEST.mkdir(parents=True, exist_ok=True)
for name, data in checked.items():
    (DEST / name).write_bytes(data)
print(f"Prepared {len(checked)} recipe cover images ({sum(map(len, checked.values()))} bytes)")
