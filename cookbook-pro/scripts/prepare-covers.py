"""Validate bundled recipe covers; optionally accept an exact high-resolution replacement ZIP."""
from pathlib import Path
import zipfile
import sys

ROOT = Path(__file__).resolve().parent.parent
ARCHIVE = ROOT / "CookBook-Pro-10-covers-web.zip"
IDS = ["tofu","tomato","potato","greens","mapo","pork-pepper","chicken","wings","pork","soup"]
EXPECTED = {name + ".webp" for name in IDS}
DEST = ROOT / "public" / "recipe-covers"

def validate(name, data):
    if not 16 <= len(data) <= 500_000:
        sys.exit("Unexpected image size: " + name)
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP" or int.from_bytes(data[4:8], "little") + 8 != len(data):
        sys.exit("Invalid WebP: " + name)
    return data

if ARCHIVE.is_file():
    with zipfile.ZipFile(ARCHIVE) as archive:
        infos = archive.infolist()
        if len(infos) != len(EXPECTED) or {x.filename for x in infos} != EXPECTED:
            sys.exit("Cover archive must contain exactly the ten named WebP files")
        checked = {item.filename: validate(item.filename, archive.read(item)) for item in infos if 16 <= item.file_size <= 500_000}
        if set(checked) != EXPECTED:
            sys.exit("Invalid cover archive entry size")
    DEST.mkdir(parents=True, exist_ok=True)
    for name, data in checked.items():
        (DEST / name).write_bytes(data)
else:
    checked = {name: validate(name, (DEST / name).read_bytes()) for name in EXPECTED}
print(f"Prepared {len(checked)} recipe cover images ({sum(map(len, checked.values()))} bytes)")
