# ClaimPoint Design System

ClaimPoint is designed to feel like a well-run college office and a printed catalogue: warm, orderly, and trustworthy.

## Colour Tokens
| Token | Hex | Use |
|---|---|---|
| `--color-ivory` | `#F7F4EC` | Page background |
| `--color-paper` | `#FFFDF8` | Raised surfaces, inputs |
| `--color-sage` | `#DDE5D7` | Quiet bands, selected state |
| `--color-forest` | `#2F4A3A` | Primary actions, links |
| `--color-charcoal` | `#22261F` | Main text |
| `--color-muted` | `#575C52` | Secondary text |
| `--color-stone` | `#D8D2C4` | Decorative dividers |
| `--color-edge` | `#7A776C` | Input and control borders |
| `--color-clay` | `#9A4F32` | "Lost" accent |
| `--color-ochre` | `#7D5A10` | "Found" accent, warnings |
| `--color-danger` | `#9B2C2C` | Errors, destructive actions |

## Typography
- **Headings**: `Fraunces` (self-hosted via `@fontsource/fraunces`)
- **Interface & Body**: `Instrument Sans` (self-hosted via `@fontsource/instrument-sans`)
- **Scale**: 12, 14, 16, 18, 22, 28, 36, 52 px (`clamp()` for headings), 16 px body, ~65ch line length, `tabular-nums` in tables.

## Spacing, Shape & Depth
- **Spacing**: 4 px base (`4, 8, 12, 16, 24, 32, 48, 72, 112`).
- **Radius**: `2–6 px` for controls and containers; `9999px` only for avatars and filter chips.
- **Depth**: Separate content with space, alignment, and `1px` rules (`--color-stone`); shadows only on overlays (modals, drawers, toasts).
- **Icons**: `lucide-react` line icons only; never emoji.

## Motion
- 150–300 ms for interface transitions; up to 600 ms for hero entrance.
- Animate `transform` and `opacity` only.
- Honour `prefers-reduced-motion: reduce` (disable movement and Lenis).
- Lenis smooth scrolling is enabled on the landing page only.
