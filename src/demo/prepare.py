"""Pack the open Keyball61 layout for the Vial protocol."""
import json
import lzma
from pathlib import Path
import sys

source = Path(__file__).with_name("keyball61.json")
definition = json.loads(source.read_text(encoding="utf-8"))
packed = lzma.compress(json.dumps(definition, separators=(",", ":")).encode())
Path(sys.argv[1]).write_bytes(packed)
