"""Erzeugt die Farbfelder für die README aus den CSS-Variablen in src/styles/global.css.

Aufruf (im Ordner frontend/):  python scripts/color-swatches.py
Ergebnis: docs/colors/*.svg (Farbfelder, Palettenstreifen, Text-Hintergrund-Paare)
und eine Kontrasttabelle auf der Konsole. Nach Farbänderungen erneut ausführen.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSS = ROOT / "src" / "styles" / "global.css"
OUT = ROOT.parent / "docs" / "colors"

# Kernfarben für den Palettenstreifen (Name, Variable)
CORE = [
    ("Night blue", "--color-text-primary"),
    ("Navy", "--color-nav-bg"),
    ("Royal blue", "--color-accent"),
    ("Ice blue", "--color-highlight"),
    ("Mint", "--color-surface-subtle"),
    ("Mist", "--color-bg"),
]

# Text-/Hintergrund-Paare, die in der App vorkommen
PAIRS = [
    ("--color-text-primary", "--color-surface", "Body text on cards"),
    ("--color-text-muted", "--color-bg", "Supporting text on the page background"),
    ("#FFFFFF", "--color-accent", "Primary buttons"),
    ("--color-nav-text", "--color-nav-bg", "Navigation"),
    ("--color-nav-active-text", "--color-nav-active-bg", "Active navigation item"),
    ("--color-footer-text", "--color-footer-bg", "Footer"),
    ("--color-highlight-text", "--color-highlight", "Match badge"),
    ("--color-text-primary", "--color-section-head", "Section headers"),
    ("--color-danger-text", "--color-danger-bg", "Error messages"),
]


def read_tokens() -> dict[str, str]:
    css = CSS.read_text(encoding="utf-8")
    root = css[css.index(":root"): css.index("}", css.index(":root"))]
    return {name: value.upper() for name, value in re.findall(r"(--color-[a-z-]+):\s*(#[0-9a-fA-F]{6})", root)}


def luminance(hex_color: str) -> float:
    channels = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(a: str, b: str) -> float:
    high, low = sorted([luminance(a), luminance(b)], reverse=True)
    return (high + 0.05) / (low + 0.05)


def text_on(hex_color: str) -> str:
    return "#FFFFFF" if contrast("#FFFFFF", hex_color) >= contrast("#121A42", hex_color) else "#121A42"


FONT = "font-family='Segoe UI, Helvetica, Arial, sans-serif'"


def swatch(hex_color: str) -> str:
    return (f"<svg xmlns='http://www.w3.org/2000/svg' width='56' height='28' viewBox='0 0 56 28'>"
            f"<rect x='0.5' y='0.5' width='55' height='27' rx='6' fill='{hex_color}' stroke='#121A42' stroke-opacity='0.2'/></svg>")


def palette(tokens: dict[str, str]) -> str:
    width, height = 140, 96
    parts = [f"<svg xmlns='http://www.w3.org/2000/svg' width='{width * len(CORE)}' height='{height}' viewBox='0 0 {width * len(CORE)} {height}'>"]
    for i, (name, var) in enumerate(CORE):
        color = tokens[var]
        fg = text_on(color)
        x = i * width
        parts.append(f"<rect x='{x}' y='0' width='{width}' height='{height}' fill='{color}'/>")
        parts.append(f"<text x='{x + 14}' y='{height - 38}' fill='{fg}' {FONT} font-size='16' font-weight='600'>{name}</text>")
        parts.append(f"<text x='{x + 14}' y='{height - 16}' fill='{fg}' {FONT} font-size='14'>{color}</text>")
    parts.append(f"<rect x='0.5' y='0.5' width='{width * len(CORE) - 1}' height='{height - 1}' rx='0' fill='none' stroke='#121A42' stroke-opacity='0.2'/></svg>")
    return "".join(parts)


def pair(fg: str, bg: str) -> str:
    return (f"<svg xmlns='http://www.w3.org/2000/svg' width='120' height='36' viewBox='0 0 120 36'>"
            f"<rect x='0.5' y='0.5' width='119' height='35' rx='6' fill='{bg}' stroke='#121A42' stroke-opacity='0.2'/>"
            f"<text x='60' y='23' text-anchor='middle' fill='{fg}' {FONT} font-size='15' font-weight='600'>Aa JobMatch</text></svg>")


def main() -> None:
    tokens = read_tokens()
    resolve = lambda v: v if v.startswith("#") else tokens[v]
    OUT.mkdir(parents=True, exist_ok=True)

    for color in set(tokens.values()) | {"#FFFFFF"}:
        (OUT / f"{color[1:]}.svg").write_text(swatch(color), encoding="utf-8")
    (OUT / "palette.svg").write_text(palette(tokens), encoding="utf-8")

    print("| Preview | Text | Background | Contrast | Used for |")
    for fg_var, bg_var, use in PAIRS:
        fg, bg = resolve(fg_var), resolve(bg_var)
        name = f"pair-{fg[1:]}-{bg[1:]}.svg"
        (OUT / name).write_text(pair(fg, bg), encoding="utf-8")
        ratio = contrast(fg, bg)
        grade = "AAA" if ratio >= 7 else "AA" if ratio >= 4.5 else "fails"
        print(f"| <img src=\"docs/colors/{name}\" width=\"120\" height=\"36\" alt=\"{use}\"> | `{fg_var}` | `{bg_var}` | {ratio:.1f}:1 ({grade}) | {use} |")

    print(f"\n{len(list(OUT.glob('*.svg')))} SVG-Dateien in {OUT}")


if __name__ == "__main__":
    main()
