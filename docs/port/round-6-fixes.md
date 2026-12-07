# Round 6 — the account nav item is a word, not an icon

The account link was the last place an icon stood in for a label in the nav. It is now text in both of its homes.

## What changed

| Where | Before | Now |
| --- | --- | --- |
| Bar (≥ 820 px) | icon-only chip, `aria-label="Account"` | text chip reading **Account** |
| Menu panel (< 820 px) | row with an account icon + "Account" | row reading **Account**, like Home / Shop / Contact |
| `icon.tsx` | `account` role mapped to lucide `User` | role removed — nothing draws it |

The registry no longer offers an `account` icon at all, so a future caller cannot reintroduce one by habit.

## The rule, simplified

An earlier attempt moved the chip into the panel only under 360 px, which forced two separate mechanisms — a width breakpoint for
the bar and another for the panel. Your phrasing gives the cleaner rule, and it is the one implemented:

> **If the menu button exists, the account lives in the menu.**

The menu button appears below 820 px, so:

- **< 820 px** — account is a row in the panel; no account chip in the bar.
- **≥ 820 px** — no panel exists, so the account is a chip in the bar.

One home at every width, never both, never neither. That also removed the 320–359 px special case: the text chip was 93 px and
overflowed those widths, and it no longer has to fit there because the panel carries the link instead.

## Specificity trap (caught, fixed)

`.m-account { display: none }` is (0,1,0); the reference's `.pill a { display: grid }` is (0,1,1) and wins. So a plain hide rule
silently lost and the row rendered as a **fifth item in the desktop pill** — "Account" appearing twice, once in the pill and once
in the actions. The hide rule is now `.nav .pill .m-account` (0,3,1), and the audit checks the visible pill items explicitly.

## Verified

```
320   cta:n  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
359   cta:n  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
360   cta:y  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
375   cta:y  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
414   cta:y  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
640   cta:y  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
768   cta:y  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
819   cta:y  chip:n  panelRow:y  pill:[Home,Shop,Contact,Account]  acctSvgs:0
820   cta:y  chip:y  panelRow:n  pill:[Home,Shop,Contact]          acctSvgs:0
900   cta:y  chip:y  panelRow:n  pill:[Home,Shop,Contact]          acctSvgs:0
1280  cta:y  chip:y  panelRow:n  pill:[Home,Shop,Contact]          acctSvgs:0
```

- `acctSvgs:0` at **every** width — no account icon is rendered anywhere.
- No overflow and no horizontal scroll at any of the 11 widths.
- The desktop pill holds exactly three links; the panel holds exactly four rows.
- Both entry points navigate: the panel row at 375 px and the bar chip at 1280 px each reach `/account`.

| Check | Result |
| --- | --- |
| `typecheck` | clean |
| `test` | 163 passing, 0 failing |
| `hydration-paths` | 5/5 clean |
| `flow-audit` | no errors |
| `console-audit` | no console errors |

Screenshots: `docs/port/evidence/6-nav/final-320-panel.png` (panel with the plain Account row),
`final-900.png` (desktop bar: brand, pill, **Account** text chip, cart, Shop all).
