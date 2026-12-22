"""Check the site's card data and images against the deck's master data.

Usage (from the repo root):
    python tools/check_cards.py [--source PATH/kartendaten.json]

Compares independently of build_cards.py, and also with karten.js, the display
texts of the printed cards, which must lie next to the source file.
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_JSON = ROOT / "assets" / "cards" / "cards-r22.json"
PAGES = ["index.html", "multiplayer.html", "multiplayer.js"]

ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument("--source", type=Path, default=ROOT.parent.parent / "daten" / "kartendaten.json")
source = ap.parse_args().source

src = json.loads(source.read_text(encoding="utf-8"))
raw = SITE_JSON.read_text(encoding="utf-8")
site = json.loads(raw)
js = (source.parent / "karten.js").read_text(encoding="utf-8")
printed = {c["code"]: c for c in json.JSONDecoder().raw_decode(js, js.index("[", js.index("window.KARTEN")))[0]}
errors = []


def plain(s):
    return re.sub("[“”]", '"', re.sub("[‘’]", "'", str(s if s is not None else "")))


def same(code, what, got, want):
    if got != want:
        errors.append(f"{code} {what}: site {got!r}, source {want!r}")


cards = {c["code"]: c for c in site["cards"]}
same("deck", "codes", [c["code"] for c in site["cards"]], [c["Code"] for c in src["karten"]])
same("deck", "size", len(cards), 32)

PLAIN = {"name": "Name", "bio": "Bio", "quote": "Zitat", "ctx": "Kontext", "src": "Quelle Titel", "short": "Kurzquelle",
         "url": "Quelle URL", "whyCred": "Begründung Glaubwürdigkeit", "whyDoom": "Begründung Doom",
         "whyPower": "Begründung Macht", "whyHypo": "Begründung Heuchelei"}
EXACT = {"cred": "Glaubwürdigkeit", "doom": "Doom", "power": "Macht", "hypo": "Heuchelei", "year": "Jahr",
         "pdoomValue": "P(doom) Spielwert"}
MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split()

for s in src["karten"]:
    code = s["Code"]
    c, p = cards[code], printed[code]
    for a, b in PLAIN.items():
        same(code, a, plain(c[a]), plain(s[b]))
        if re.search("[\"']", c[a]) and a != "url":
            errors.append(f"{code} {a}: straight quotes")
    for a, b in EXACT.items():
        same(code, a, c[a], s[b])
    # As on the printed card
    for a, b in {"quote": "quote", "bio": "bio", "name": "name", "group": "group", "cred": "cred", "doom": "doom",
                 "power": "power", "hypo": "hyp", "cardDate": "date", "pdoom": "pdoom"}.items():
        same(code, f"{a} (karten.js)", c[a], p[b])
    fame = p["fame"]
    same(code, "fame", c["fame"], f"{fame:,}" if isinstance(fame, int) else fame)
    same(code, "wiki", c["wiki"], s["Wikipedia-Artikel"] if isinstance(fame, int) else "")
    # Date on the card must agree with the full date
    same(code, "cardDate", c["cardDate"], src["kartendatum"][code])
    iso = str(s["Datum"])
    if "-" in iso:
        y, m, d = iso.split("-")
        same(code, "cardDate/date", c["cardDate"], f"{MONTHS[int(m) - 1]} {y}")
        same(code, "date", c["date"].upper(), f"{int(d)} {MONTHS[int(m) - 1]} {y}")
    # P(doom): ours or theirs must be said, and "≈" of ours too
    if c["pdoomValue"] == "?":
        same(code, "pdoom", (c["pdoom"], c["pdoomOwn"]), ("?", None))
    else:
        if str(c["pdoomValue"]) not in c["pdoom"]:
            errors.append(f"{code} pdoomValue {c['pdoomValue']} is not in {c['pdoom']!r}")
        same(code, "note says whose number", c["pdoomNote"].startswith("Our estimate"), c["pdoomOwn"] is False)
        same(code, "source calls it an estimate", str(s["P(doom)-Quelle"]).startswith("Schätzung"), c["pdoomOwn"] is False)
        if c["pdoomOwn"] is False and not c["pdoom"].startswith("≈"):
            errors.append(f"{code} our estimate without ≈")
    # Internal notes must not leak
    for part in re.split(r"(?<=[.!?])\s+", str(s["Hinweise"] or "")):
        if len(part) > 25 and plain(part) in plain(raw):
            errors.append(f"{code} internal note on the site: {part!r}")
    # Links without cut-off brackets
    for u in [c["url"], c["pdoomUrl"], c["wiki"], c["creditUrl"]] + [m["url"] for m in c["more"]]:
        if u and (not u.startswith("https://") or u.count("(") != u.count(")") or u[-1] in ".,;"):
            errors.append(f"{code} link looks broken: {u}")
    # Image exists, right type and size (VP8/VP8L/VP8X header)
    f = ROOT / c["img"]
    if not f.is_file():
        errors.append(f"{code} image missing: {c['img']}")
        continue
    b = f.read_bytes()
    if b[:4] != b"RIFF" or b[8:12] != b"WEBP":
        errors.append(f"{code} not a WebP file")
        continue
    kind = b[12:16]
    if kind == b"VP8X":
        size = (int.from_bytes(b[24:27], "little") + 1, int.from_bytes(b[27:30], "little") + 1)
    elif kind == b"VP8L":
        n = int.from_bytes(b[21:25], "little")
        size = ((n & 0x3FFF) + 1, ((n >> 14) & 0x3FFF) + 1)
    else:
        size = (int.from_bytes(b[26:28], "little") & 0x3FFF, int.from_bytes(b[28:30], "little") & 0x3FFF)
    same(code, "image size", size, (720, 1120))

# Every local file the pages mention exists
for page in PAGES:
    html = (ROOT / page).read_text(encoding="utf-8")
    for ref in sorted(set(re.findall(r"\./assets/[\w./-]+\.\w+", html))):
        if not (ROOT / ref).is_file():
            errors.append(f"{page}: {ref} does not exist")
    for code, alt in re.findall(r'assets/cards/([A-H][1-4])\.webp" alt="Card (\w\d)', html):
        same(page, "image/alt", code, alt)

print("\n".join(errors) if errors else f"OK: {len(cards)} cards match the source, all images exist")
sys.exit(1 if errors else 0)
