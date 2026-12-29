# Label vs Field Hover Testbed — CON-7655

A tiny static site that reproduces the shape behind
[CON-7655](https://linear.app/contextqa/issue/CON-7655): a hover step that lands on a
field's **name (label)** instead of the **field**, so the dropdown arrow never appears
and the next step fails.

No build step, no dependencies, no data leaves the browser.

```
index.html
styles.css
app.js
README.md
```

---

## Deploy on GitHub Pages

1. Create a repo and upload these four files to the repo root.
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch
   `main`, folder `/ (root)`.
3. The site goes live at `https://<user>.github.io/<repo>/` in a minute or two.

That URL is what you point the ContextQA test cases at.

---

## Why the page triggers the bug

Each dropdown field is built the way the affected app is:

- The **label sits outside** the field wrapper, so hovering it reveals nothing.
- The arrow is `visibility: hidden` until `.field-wrap:hover` — genuinely hidden, so
  automation cannot click it either.
- The label text equals the field's accessible name, so a `text=<Label>` locator
  resolves to **exactly one** element. That is precisely the case the 14 Dec hotfix
  did not cover.

So: hover the field → arrow appears → click arrow → pick an option.
Hover the label → nothing appears → the next step fails or heals onto **Save**.

---

## What is on the page

| # | Section | Purpose |
|---|---|---|
| 1 | Primary Object Type | Main repro. `<label for>` wiring. Arrow id `#ocp-dropdown-icon`. |
| 2 | Secondary Object Type | Same bug via `aria-labelledby` (a `<span>`, not a `<label>`). |
| 3 | Mapping Object Type | Inside a nested group — build this one as a **step group**. |
| 4 | Account Name / Account Number / Record Status | Controls: type, value check, native `<select>`. |
| 5 | Cancel / Submit Request | Controls: click a button by its text. Must not change. |
| — | **Save** | The trap. A healed step usually lands here. |

### The verdict element

The sidebar renders a machine-readable verdict you can assert on.

| Element | Meaning |
|---|---|
| `#verdict` | `PASS` / `FAIL` / `PENDING` |
| `#verdict-reason` | One line explaining the verdict |
| `#label-hover-count` | Hovers that rested on a name — must stay `0` |
| `#field-hover-count` | Hovers that rested on a field |
| `#arrow-shown` | Whether an arrow was ever revealed |
| `#dropdown-opened` | Whether a dropdown ever opened |
| `#save-clicked` | Whether Save was clicked — must stay `no` |
| `#save-banner` | Hidden until Save is clicked |
| `#event-log` | Ordered log of everything that happened |

Rules: `FAIL` if Save was clicked **or** any hover rested on a name;
`PASS` once an option is selected with neither of those; otherwise `PENDING`.

A hover only counts after the pointer **rests for 250 ms**, so a mouse travelling
across a label on its way to the field is not reported as a landing.

`window.__testbed.get()` returns the whole state as JSON if you prefer to read it in
a script step.

---

## Suggested ContextQA cases

**TC-A — Dropdown in a step group (the repro).**
Put steps 2–4 in a step group, since that is where the regression lived.

1. Navigate to the site.
2. Hover `Mapping Object Type` field.
3. Click the dropdown arrow.
4. Select `One to Many`.
5. Verify `#verdict` equals `PASS`.
6. Verify `#label-hover-count` equals `0`.
7. Verify `#save-clicked` equals `no`.

**TC-B — `aria-labelledby` variant.** Same as TC-A against Secondary Object Type.

**TC-C — Controls, must not regress.**
Type `Globex Corp` into Account Name · value-check Account Number = `ACC-100294` ·
select `Active` in Record Status · click the button whose text is `Submit Request` ·
verify `#verdict` is not `FAIL`.

**TC-D — Negative check (confirm the page really detects the bug).**
Hover the **label** `Primary Object Type` and wait ~1 s, then verify `#verdict`
equals `FAIL`. This one should pass on both builds — it proves the detector works.

---

## Running it locally

```bash
python3 -m http.server 8080
# then open http://localhost:8080
```

Opening `index.html` straight from disk works too.
