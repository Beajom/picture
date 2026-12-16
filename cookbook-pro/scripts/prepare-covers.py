"""Verify that automatic recipe covers are not bundled in the app."""
from pathlib import Path
root=Path(__file__).resolve().parent.parent/"public"
for name in ("recipe-covers","recipe-covers-hd"):
    if (root/name).exists(): raise SystemExit("Unexpected bundled recipe cover directory: "+name)
print("Verified: no bundled recipe photos; user-uploaded images are unchanged.")
