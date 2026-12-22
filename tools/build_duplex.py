"""Build the one-file duplex PDFs: fronts and card backs interleaved.

Usage (from the repo root):
    uv run --no-project --with pypdf python tools/build_duplex.py [EXPORT_DIR]

EXPORT_DIR holds the rendered fronts and the *_Rueckseiten.pdf card backs.

Page order: front 1, back 1, ... front 4, back 4, image credits.
"""
import sys
from pathlib import Path

from pypdf import PdfReader, PdfWriter

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "assets" / "pdf"
EXPORT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent.parent / "export"

for name in ("TopDoom_A4", "TopDoom_Letter", "TopDoom_A4_InkSaver", "TopDoom_Letter_InkSaver"):
    fronts = PdfReader(EXPORT / f"{name}.pdf")
    backs = PdfReader(EXPORT / f"{name}_Rueckseiten.pdf")
    if (len(fronts.pages), len(backs.pages)) != (5, 4):
        raise SystemExit(f"{name}: expected 5 fronts and 4 backs")
    out = PdfWriter()
    for i, page in enumerate(fronts.pages):
        out.add_page(page)
        if i < len(backs.pages):
            out.add_page(backs.pages[i])
    out.add_metadata({k: v for k, v in (fronts.metadata or {}).items() if k == "/Title"})
    # The same card back is embedded 36 times. Masks merge first, then the images
    # that use them, then the forms that use those, so one pass is not enough.
    for _ in range(4):
        out.compress_identical_objects()
    target = PDF / f"{name}_Duplex.pdf"
    out.write(target)
    print(target.name, len(out.pages), "pages", target.stat().st_size, "bytes")
