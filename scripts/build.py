"""Package the Chrome extension with stable file order and timestamps."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "extension"
with ZipFile(root / "subtly.zip", "w") as archive:
    for file in sorted(source.rglob("*")):
        path = file.relative_to(source)
        if any(part.startswith(".") for part in path.parts):
            continue
        if file.is_symlink():
            raise ValueError(f"Unexpected symlink in extension: {path}")
        if file.is_file():
            entry = ZipInfo(path.as_posix())
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, file.read_bytes(), compress_type=ZIP_DEFLATED)
