"""Optional maintenance tool, never run by the product or CI.

Use Python + fontTools at the exact version in the reviewed manifest.
Downloads require --download; source/derived hashes must match before replacing.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
from urllib.request import urlopen
from urllib.parse import unquote, urlsplit
import fontTools
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

args = argparse.ArgumentParser()
args.add_argument("--download", action="store_true")
args.add_argument("--write", action="store_true")
options = args.parse_args()
repo = Path(__file__).resolve().parent.parent
root = repo / "public/fonts/pack"
manifest = json.loads((root / "manifest.json").read_text())
if fontTools.__version__ != manifest["fontToolsVersion"]:
    raise SystemExit("Use the exact reviewed fontTools version from manifest.json")
cache = repo / "work/font-pack"
cache.mkdir(parents=True, exist_ok=True)
for index, (key, entry) in enumerate(manifest["fonts"].items(), 1):
    for weight, item in entry["weights"].items():
        url = urlsplit(item["source"])
        if url.scheme != "https" or url.netloc != "raw.githubusercontent.com" or not url.path.startswith(f'/google/fonts/{manifest["sourceCommit"]}/'):
            raise SystemExit("Unexpected source origin")
        source = cache / unquote(url.path.rsplit("/", 1)[-1])
        if not source.exists():
            if not options.download:
                raise SystemExit("Source missing; --download explicitly enables official downloads")
            source.write_bytes(urlopen(item["source"], timeout=60).read())
        data = source.read_bytes()
        if hashlib.sha256(data).hexdigest() != item["sourceSha256"]:
            raise SystemExit("Source hash mismatch")
        if item["modified"]:
            font = TTFont(io.BytesIO(data), recalcTimestamp=False)
            axes = {a.axisTag: int(weight) if a.axisTag == "wght" else a.defaultValue for a in font["fvar"].axes}
            font = instantiateVariableFont(font, axes, inplace=True)
            family = entry["localFamily"]
            style = "Bold" if weight == "700" else "Regular"
            values = {1: family, 2: style, 3: f"{family}-{style}", 4: f"{family} {style}", 6: f"RS-F{index:02}-{style}", 16: family, 17: style, 25: f"RSF{index:02}"}
            for record in font["name"].names:
                if record.nameID in values:
                    record.string = values[record.nameID].encode(record.getEncoding())
            out = io.BytesIO()
            font.save(out)
            data = out.getvalue()
            font.close()
        if hashlib.sha256(data).hexdigest() != item["sha256"]:
            raise SystemExit(f"Derived hash mismatch: {key}/{weight}; no replacement performed")
        if options.write:
            (root / item["file"]).write_bytes(data)
    print(f"Verified {key}")
