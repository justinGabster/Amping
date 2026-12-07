"""Compress and split the Project CCHAIN CSVs that exceed GitHub's 100 MB limit.

Each CSV becomes datasets/large/<name>.csv.gz.partNN, with every part under
PART_MB. The raw CSVs stay git-ignored; the parts are committed.

Restore with:  python tools/restore_large_data.py

Run from the repository root:
    python tools/pack_large_data.py
"""

from __future__ import annotations

import hashlib
import json
import zlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "datasets"
OUT = SRC / "large"
PART_MB = 95
LIMIT_MB = 100
CHUNK = 16 * 1024 * 1024


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(CHUNK), b""):
            h.update(block)
    return h.hexdigest()


def pack(csv: Path) -> dict:
    part_size = PART_MB * 1024 * 1024
    for old in OUT.glob(f"{csv.name}.*.part*"):
        old.unlink()
    comp = zlib.compressobj(6, zlib.DEFLATED, 31)
    parts, idx, written = [], 0, 0
    out = None

    def write(data: bytes) -> None:
        nonlocal out, idx, written
        while data:
            if out is None or written >= part_size:
                if out:
                    out.close()
                idx += 1
                name = f"{csv.name}.gz.part{idx:02d}"
                parts.append(name)
                out = (OUT / name).open("wb")
                written = 0
            take = data[: part_size - written]
            out.write(take)
            written += len(take)
            data = data[len(take):]

    with csv.open("rb") as f:
        for block in iter(lambda: f.read(CHUNK), b""):
            write(comp.compress(block))
    write(comp.flush())
    out.close()
    return {"file": csv.name, "bytes": csv.stat().st_size, "sha256": sha256(csv), "parts": parts}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    big = sorted(p for p in SRC.glob("*.csv") if p.stat().st_size > LIMIT_MB * 1024 * 1024)
    manifest = []
    for csv in big:
        print(f"packing {csv.name} ({csv.stat().st_size / 2**20:.0f} MB)...", flush=True)
        entry = pack(csv)
        size = sum((OUT / p).stat().st_size for p in entry["parts"]) / 2**20
        print(f"  -> {len(entry['parts'])} part(s), {size:.0f} MB compressed", flush=True)
        manifest.append(entry)
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2))
    if not big:
        sys.exit("no CSVs over the limit found")


if __name__ == "__main__":
    main()
