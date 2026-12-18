"""Build a deterministic, uncompressed ZIP from finished recordings only."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
output = root / "release" / "focusify-atlas-1.zip"
output.parent.mkdir(exist_ok=True)
manifest = root / "music" / "atlas.json"
catalog = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {atlas} from "./src/shared/collection.ts";console.log(JSON.stringify(atlas))'
], cwd=root))
if len(catalog) != 100:
    raise ValueError("Expected 100 titles")
rows = []
seen = set()
with ZipFile(output, "w", allowZip64=False) as z:
    for i, (title, duration, *_) in enumerate(catalog, 1):
        name = f"{i:02}.opus"
        path = source / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(name)
        streams = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_streams", "-of", "json", path
        ]))["streams"]
        stream, = streams
        tags = stream["tags"]
        if (stream["codec_name"] != "opus" or stream["channels"] != 2
                or stream["sample_rate"] != "48000" or abs(float(stream["duration"]) - duration) > 1
                or tags["title"] != title or tags["track"] != str(i)
                or tags["artist"] != "Focusify" or tags["album"] != "Atlas"):
            raise ValueError(f"Unexpected media for {i}: {title}")
        data = path.read_bytes()
        digest = hashlib.sha256(data).hexdigest()
        if digest in seen:
            raise ValueError(f"Duplicate track {name}")
        seen.add(digest)
        z.writestr(ZipInfo("Atlas/" + name), data)
        rows.append(dict(offset=z.fp.tell()-len(data), size=len(data), sha256=digest))
    z.writestr(ZipInfo("Atlas/CREDITS.md"), (root/"music/CREDITS.md").read_bytes())
if output.stat().st_size >= 2**31:
    raise ValueError("Archive exceeds GitHub release asset size limit")
with output.open("rb") as f:
    sha = hashlib.file_digest(f, "sha256").hexdigest()
index = dict(asset=output.name, bytes=output.stat().st_size, sha256=sha, tracks=rows)
if manifest.exists() and json.loads(manifest.read_text()) != index:
    raise ValueError("This archive differs from the pinned edition")
manifest.write_text(json.dumps(index, indent=2) + "\n")
output.with_suffix(".zip.sha256").write_text(f"{sha}  {output.name}\n")
print(output, index["bytes"], sha)
