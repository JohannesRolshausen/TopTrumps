"""Build assets/cards/cards-r22.json from the deck's master data.

Usage (from the repo root):
    python tools/build_cards.py [--source PATH/kartendaten.json]

Everything comes from kartendaten.json, except what only the website knows:
groups, credits, icons and each card's credit / creditUrl are carried over from
the existing site JSON. P(doom) notes are written by hand below, because the
source column is an internal working note in German. The internal columns
"Hinweise" and "Prüfstatus" are never read.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SOURCE = ROOT.parent.parent / "daten" / "kartendaten.json"
SITE_JSON = ROOT / "assets" / "cards" / "cards-r22.json"

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

# code: (own, note)
#   own True  = a number the person (or a named person behind the letter) gave
#   own False = our estimate, shown with "≈"
#   own None  = no number, shown as "?"
PDOOM_NOTES = {
    "A1": (True, "Hinton's own number: BBC Radio 4 Today, 27 Dec 2024, reported by The Guardian. On BBC Newsnight, 9 Sep 2026, he called 10% within ten years 'not unreasonable'."),
    "A2": (True, "Bengio's own number: 'around, like, 20 per cent', ABC Australia, Background Briefing, July 2023."),
    "A3": (None, "No public number."),
    "A4": (False, "Our estimate, Russell names no number. It takes his own picture of Russian roulette literally: 1 in 6."),
    "B1": (False, "Our estimate, Altman names no number. He says the risk is 'not zero' and that 10% is not right (Fortune, 15 Sep 2026)."),
    "B2": (False, "Our estimate. On 60 Minutes (CBS, 13 Dec 2026) Amodei put the extinction risk 'much lower' than 10%. His 25% from 2025 was about things going 'really, really badly', not only extinction."),
    "B3": (False, "Our estimate, Hassabis names no number. He calls the risk 'definitely non-zero' and 'probably non-negligible' (Lex Fridman, 2025)."),
    "B4": (True, "Musk's own number: 'about 10% or 20%', Abundance Summit, March 2024. Confirmed in The Economist, July 2026."),
    "C1": (None, "No public number. Calls warnings of AI extinction a hoax (Truth Social, 14 Sep 2026)."),
    "C2": (False, "Our estimate, Obama names no number. He says he is 'not a doomer', but sees an existential danger in self-improving models (Sep 2026)."),
    "C3": (False, "Our estimate, Sunak names no number. In 2023 he said it was not a risk to lose sleep over 'right now'. In 2026 he was worried about the risk to humanity (Sunday Times)."),
    "C4": (False, "Our estimate, von der Leyen names no number. She warned of self-improving models in 2026 and quoted the CAIS statement on extinction risk in 2023."),
    "D1": (None, "No public number."),
    "D2": (None, "No public number."),
    "D3": (True, "Based on Bostrom's own words: in 'Existential Risks' (2002) he called setting it below 25% 'misguided'. That covers all existential risks together, not only AI. More than 25% is shown as 26%."),
    "D4": (True, "Yudkowsky's own answer was 'yes' (The New York Times, Dec 2023). The 95% follows Wikipedia's P(doom) list, which has him at more than 95%."),
    "E1": (None, "No public number."),
    "E2": (False, "Our estimate, Harari names no number. He sees the danger as man-made and manageable (June 2025), but said in 2023 that AI could cause our extinction."),
    "E3": (True, "Tegmark's own number: more than 90%, on X, 30 Apr 2025. Shown as 91%."),
    "E4": (False, "Our estimate, Kurzgesagt names no number. The video asks whether AI is 'Humanity's Final Invention?'."),
    "F1": (False, "Our estimate, Guterres names no number. He called 'runaway artificial intelligence' one of 'three existential threats' (16 Sep 2026)."),
    "F2": (False, "Our estimate, the King names no number. He spoke of 'the existential dangers of such technologies falling into the wrong hands' (17 Sep 2026), so mostly of misuse."),
    "F3": (False, "Our estimate, Gates names no number. He calls AI 'the most dangerous thing that humans have ever gone near', but finds misuse more urgent than losing control (Sep 2026)."),
    "F4": (False, "Our estimate, the Pope names no number. The encyclical warns of humanity's power over itself, not of extinction."),
    "G1": (True, "Not in the statement itself. It is the number of its author, CAIS director Dan Hendrycks: more than 80%, on X, 2023. Shown as 81%."),
    "G2": (True, "Not in the letter itself. It is the range of FLI co-founder Jaan Tallinn: 10–90% (BBC, 2026, via pdoomtracker.com)."),
    "G3": (False, "Our estimate, the Clock gives no number. It stands at 85 seconds, closer to midnight than ever, but AI is only one of several dangers it counts."),
    "G4": (True, "Not in the letter itself. It is the number of co-signer Daniel Kokotajlo: more than 70% (Lex Fridman, 2026, via pdoomtracker.com). Shown as 71%."),
    "H1": (None, "The AI declines to answer. That is our joke, not a quote."),
    "H2": (None, "The AI declines to answer. That is our joke, not a quote."),
    "H3": (None, "The AI declines to answer. That is our joke, not a quote."),
    "H4": (None, "The AI declines to answer. That is our joke, not a quote."),
}


def smart_quotes(s):
    """Straight to typographic quotes, same rules as the card renderer."""
    out = []
    for i, ch in enumerate(s):
        prev = s[i - 1] if i else " "
        nxt = s[i + 1] if i + 1 < len(s) else " "
        opening = prev.isspace() or prev in "([{—–“‘…/"
        if ch == '"':
            out.append("“" if opening else "”")
        elif ch == "'":
            out.append("‘" if opening and not nxt.isspace() else "’")
        else:
            out.append(ch)
    return "".join(out)


def text(value):
    return smart_quotes(str(value or "").strip())


def urls(value):
    """All http(s) links in a note, without the punctuation around them."""
    found = []
    for u in re.findall(r"https?://[^\s,]+", str(value or "")):
        while u[-1] in ".;:" or (u[-1] == ")" and u.count(")") > u.count("(")):
            u = u[:-1]
        if u not in found:
            found.append(u)
    return found


def long_date(iso):
    m = re.fullmatch(r"(\d{4})-(\d\d)-(\d\d)", iso)
    return f"{int(m[3])} {MONTHS[int(m[2]) - 1]} {m[1]}" if m else iso


def pdoom_text(card):
    """Like the printed card: a range also shows the value it plays with."""
    raw = str(card["P(doom)"]).strip()
    if re.search(r"\d\s*–\s*\d", raw):
        return f"{raw} ({card['P(doom) Spielwert']}%)"
    return raw


def build_card(c, old, group, card_date):
    code = c["Code"]
    views = c["Aufrufe pro Monat"]
    has_wiki = isinstance(views, int)
    lang = str(c["Originalsprache"] or "")
    own, note = PDOOM_NOTES[code]
    value = c["P(doom) Spielwert"]
    if (own is None) != (value == "?"):
        raise SystemExit(f"{code}: P(doom) note does not fit the value {value!r}")
    links = urls(c["P(doom)-Quelle"])
    return {
        "code": code,
        "g": group["id"],
        "color": group["color"],
        "group": group["name"],
        "name": text(c["Name"]),
        "bio": text(c["Bio"]),
        "quote": text(c["Zitat"]),
        "lang": "" if lang == "English" else text(lang),
        "ctx": text(c["Kontext"]),
        "src": text(c["Quelle Titel"]),
        "short": text(c["Kurzquelle"]),
        "url": c["Quelle URL"],
        "date": long_date(str(c["Datum"])),
        "cardDate": card_date,
        "year": int(c["Jahr"]),
        "fame": f"{views:,}" if has_wiki else str(views),
        "fameNote": "Wikipedia views per month" if has_wiki else "Loses on Fame against any number",
        "wiki": c["Wikipedia-Artikel"] if has_wiki else "",
        "cred": c["Glaubwürdigkeit"],
        "doom": c["Doom"],
        "power": c["Macht"],
        "hypo": c["Heuchelei"],
        "whyCred": text(c["Begründung Glaubwürdigkeit"]),
        "whyDoom": text(c["Begründung Doom"]),
        "whyPower": text(c["Begründung Macht"]),
        "whyHypo": text(c["Begründung Heuchelei"]),
        "pdoom": pdoom_text(c),
        "pdoomValue": value,
        "pdoomOwn": own,
        "pdoomNote": smart_quotes(note),
        "pdoomUrl": links[0] if links else "",
        "more": [{"url": u, "label": re.sub(r"^www\.", "", urlparse(u).netloc)}
                 for u in urls(c["Belege Begründungen"])],
        "credit": old["credit"],
        "creditUrl": old["creditUrl"],
        "img": f"./assets/cards/{code}.webp",
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    ap.add_argument("--site", type=Path, default=SITE_JSON, help="existing site JSON to take credits, groups and icons from")
    args = ap.parse_args()

    src = json.loads(args.source.read_text(encoding="utf-8"))
    site = json.loads(args.site.read_text(encoding="utf-8"))
    old = {c["code"]: c for c in site["cards"]}
    groups = {g["id"]: g for g in site["groups"]}

    cards = [build_card(c, old[c["Code"]], groups[c["Code"][0]], src["kartendatum"][c["Code"]]) for c in src["karten"]]
    out = {"groups": site["groups"], "cards": cards, "credits": site["credits"], "icons": site["icons"]}
    SITE_JSON.parent.mkdir(parents=True, exist_ok=True)
    SITE_JSON.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    print(f"{SITE_JSON.relative_to(ROOT)}: {len(cards)} cards")


if __name__ == "__main__":
    main()
