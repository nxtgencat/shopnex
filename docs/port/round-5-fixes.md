# Round 5 — the account link moves into the menu on narrow phones

Round 4 put "Shop all" back in the bar from 480 px. On a phone it still could not sit beside the brand *and* the account chip:
the actions group was 257 px, and with a 113 px brand the bar needed 375 px of internal width before it broke even. Your report was
right — the account chip is the thing that can move, and once it does the button fits a common phone.

## What changed

`site-header.tsx` now renders the account link **twice**, and CSS decides which one is on screen:

- `.chip.ic.acct` — the icon-only chip in the action group, as before.
- `.m-account` — a row inside the menu panel, with the account icon and the label "Account".

| Width | Bar | Menu panel |
| --- | --- | --- |
| ≤ 359 px | account chip, **no** "Shop all" (it genuinely does not fit) | no account row — it is already in the bar |
| 360–819 px | **"Shop all"** shown, account chip hidden | **"Account" row** with icon |
| ≥ 820 px | account chip + "Shop all", both in the bar | no account row |

There is no width where the account is unreachable, and no width where the nav has no route to the catalogue.

## The cutoff is measured

With the chip gone and the button in flow, the bar's spare space is:

| Width | Spare with account chip removed | Result |
| --- | --- | --- |
| 320 | −26 px | button hidden, chip stays |
| 340 | −6 px | button hidden, chip stays |
| 359 | −1 px | button hidden, chip stays |
| **360** | **+2 px** | button shown, chip moves to panel |
| 375 | +11 px | the common phone |
| 390 | +26 px | |
| 414 | +50 px | |
| 480 | +116 px | |

So the breakpoint is 360 px, not 480. Moving one 38 px chip plus an 8 px gap buys back 46 px, which is more than half the 88 px
the button costs — enough to make it work at 375 px, the width that matters most.

## Verified

```
320   brand:y  cta:n  acct-bar:y  acct-menu:-  pill:4    (no account row in the panel)
359   brand:y  cta:n  acct-bar:y  acct-menu:-  pill:4
360   brand:y  cta:y  acct-bar:n  acct-menu:y  pill:4
375   brand:y  cta:y  acct-bar:n  acct-menu:y  pill:4
414   brand:y  cta:y  acct-bar:n  acct-menu:y  pill:4
640   brand:y  cta:y  acct-bar:n  acct-menu:y  pill:4
768   brand:y  cta:y  acct-bar:n  acct-menu:y  pill:4
820   brand:y  cta:y  acct-bar:y  acct-menu:n  pill:4
960   brand:y  cta:y  acct-bar:y  acct-menu:n  pill:4
1280  brand:y  cta:y  acct-bar:y  acct-menu:n  pill:4
```

- No row reports overflow (nothing escapes the nav's box, no horizontal scroll) at 16 widths from 320 to 1280.
- `pill:4` everywhere — the account row never becomes a fifth item in the desktop pill. (An earlier version of the rule was not
  scoped to the panel and did exactly that; it is now bounded to 360–819 px.)
- Clicking the panel's "Account" row navigates to `/account` and closes the panel.

| Check | Result |
| --- | --- |
| `typecheck` | clean |
| `test` | 163 passing, 0 failing |
| `hydration-paths` | 5/5 clean |
| `flow-audit` | no errors |

Screenshots: `docs/port/evidence/6-nav/menu-panel-375.png` (panel open with the Account row), `w320.png` (the fallback: chip in the
bar, no button), `sm-640`, `md-820`, `md-900`, `lg-1280`.

## Why not hide the button under 360 and call it done

At 320–359 px the button cannot fit beside the brand, the cart and the menu button without shrinking the brand or the pills, and
shrinking the brand to make room would be a worse trade than moving the account link. The account chip stays there, because the
menu panel still offers Home / Shop / Contact and the visitor can reach the catalogue from Home or Shop — so nothing is lost that
was ever reachable.
