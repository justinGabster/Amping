"""Rebuild the large Project CCHAIN CSVs from datasets/large/*.gz.partNN.

Joins the parts, decompresses to datasets/<name>.csv, and checks each file's
SHA-256 against datasets/large/manifest.json. Skips files that already exist
and match.

Run from the repository root after cloning:
    python tools/restore_large_data.py
"""

from __future__ import annotations

import hashlib
import json
import zlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "datasets" / "large"
DST = ROOT / "datasets"
CHUNK = 16 * 1024 * 1024


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(CHUNK), b""):
            h.update(block)
    return h.hexdigest()


def restore(entry: dict) -> None:
    target = DST / entry["file"]
    if target.exists() and target.stat().st_size == entry["bytes"] and sha256(target) == entry["sha256"]:
        print(f"{entry['file']}: already present, skipping")
        return
    print(f"{entry['file']}: restoring from {len(entry['parts'])} part(s)...", flush=True)
    dec = zlib.decompressobj(31)
    tmp = target.with_suffix(".csv.tmp")
    with tmp.open("wb") as out:
        for name in entry["parts"]:
            with (SRC / name).open("rb") as f:
                for block in iter(lambda: f.read(CHUNK), b""):
                    out.write(dec.decompress(block))
    if sha256(tmp) != entry["sha256"]:
        tmp.unlink()
        sys.exit(f"{entry['file']}: checksum mismatch, parts may be incomplete")
    tmp.replace(target)
    print(f"  ok ({entry['bytes'] / 2**20:.0f} MB)")


def main() -> None:
    manifest = json.loads((SRC / "manifest.json").read_text())
    for entry in manifest:
        restore(entry)


if __name__ == "__main__":
    main()
