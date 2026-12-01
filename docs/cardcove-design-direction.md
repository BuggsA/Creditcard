# CardCove design direction — The independent card ledger

## Decision
Position CardCove as a calm, independent financial instrument: **Know what your cards are worth.** Not an affiliate marketplace, not a bank, not a points-hacking casino. The signature object is a value statement: rewards + usable credits − fees = estimated net value. The visual motif is a cove contour/tide line, supporting the ledger rather than competing with the data.

## Why change
The existing homepage opens with a fan of premium cards and floating winner badges. This looks like a familiar comparison/fintech landing page and puts the issuer brand ahead of the product's own distinctive mechanism. It also foregrounds first-year winners before explaining the assumptions. Preserve the existing C-and-card logo, self-hosted Newsreader and Schibsted Grotesk, theme toggle, custom icons and chart engine. Do not add stock photography, new dependencies or fake issuer card art.

## Visual vocabulary
- Light: warm paper (#F3EFE4), paper surface (#FFFDF7), deep harbor ink (#18362F), functional teal (#1B6B58), brass/sun CTA (#E8C576). Dark: deep harbor (#102522), raised water (#162E2A), warm ink (#F4F1E6), tide mint (#B1DDC4), same brass CTA. Chart rewards use teal, not CTA gold. Keep red for real costs and warnings, purple for signup bonuses and blue for credits.
- Newsreader headlines, deliberate line breaks; Schibsted Grotesk for all controls and tabular figures. Numbers should align, use labels and units, and have no fake precision. Headline 43–78px on home, body 16–19px, controls 13–14px; never make caveats unreadably small.
- Use fine horizontal rules and squared 4–6px corners. Prefer ledger rows, one deliberate highlight, and plain paper to cards nested in cards. Reserve contour motif for hero or editorial section openings. No gratuitous gradients, glass, glowing borders or icon badges.
- Signature component: a labeled value statement with line items, a strong double rule above net value, a contrasting paper surface, and a small perforated edge. Reuse on card detail and compare pages only where it clarifies actual economics. Never invent a bank statement or a guaranteed outcome. The homepage uses a clearly marked hypothetical example ($360 + $120 − $95 = $385); real results must come from the engine.

## Page-by-page direction
| Surface | Main job | Design instruction |
|---|---|---|
| Home | Explain and invite | Brand-led headline, sample ledger, one calculator CTA, wallet secondary, assumptions visible; below fold simple ranking rows, not a gallery of equal tiles. |
| Calculator | Explore net value | Make monthly spend and assumptions discoverable. Pin the header, keep sorting and compare controls visible. Emphasize recurring value alongside year one; show bonus, credits and fee separately; do not hide caveats in tooltips. Keep power-user table. |
| Card detail | Explain economics | Card name + issuer identity first, then year-one and renewal figures with source dates and conditions. Use a statement-like breakdown; include why it may not fit. Card art subordinate to analysis. |
| Compare | Resolve a decision | Two columns, one shared spending profile, signed value differences, show when the winner changes; avoid declaring a universal winner. |
| Wallet | Assign purchases | Show a readable spending-category → card map, shared caps, estimated incremental benefit and combined fees. |
| Offer watch | Track changes | Date-led timeline; issuer link, old/new values, channel limitations. Do not mark a global date as verification of every field. |
| Stories | Explain the math | Editorial Newsreader title, readable prose, one meaningful chart, explicit assumptions. |

## Implementation in this branch
- New home hero and value statement in the **generator** and checked-in generated homepage, not just a one-off HTML patch.
- Shared palette tokens in base.css, local home layout refinements in page.css, calculator visual refinements in styles.css. Existing data, interactions, URLs, nav, theme persistence, source links and fonts preserved.
- Removed unsupported blanket offer verification wording from the home trust line. The separate card accuracy PR still needs to land independently.

## Review checklist for Claude
1. Rebuild with the repository's existing page generator, compare the generated homepage with the checked-in version, and regenerate OG assets after confirming the design. Do not overwrite the other PR's card data. Resolve conflicts before merging.
2. Inspect desktop widths 1440/1280/1024, tablet 768, and 390/320px mobile, both themes and device-default mode. Header/nav must remain usable and no page should horizontally scroll except intentional data tables; hero CTA before illustration on mobile. Check long card names, negative numbers and large wallet values.
3. Verify keyboard navigation, focus visibility, reduced motion, text contrast (WCAG AA target), non-color indicators, readable type, and usable touch targets. Test links, filters, sort, expanded rows, comparison, wallet, share hash and theme toggle.
4. Audit typography, token overrides, legacy CSS duplication and old hero selectors; remove dead rules only after visual confirmation. Update OG image generator, icons/manifest/theme-color to match the chosen palette after screenshot review. Preserve accessibility, privacy and SEO. Run engine tests separately after merging data fixes.
5. Extend the ledger component to card detail, compare and wallet only after home and calculator approval. In a follow-up, consolidate shared design tokens and repeated components rather than piling on more CSS overrides.

## Acceptance
A visitor understands in five seconds what the site does differently: it computes estimated value for their spending, after fees. Home and calculator feel like the same brand. No decorative element outranks the decision. Light and dark themes are coherent. Estimates are never implied to be guarantees. No changes to card terms, rankings logic, or production deployment in this design PR. No visual/browser or automated testing performed in this pass.

## Interaction direction — make the math tangible

Implemented in the next commit: the homepage value statement becomes a live, keyboard-operable card preview. Visitors select any personal card, adjust monthly spending and a spending mix, and choose whether to count estimated usable credits. Real values come from the shared engine; the initial illustrative fallback remains for no JavaScript. The calculator link carries the preview spending mix, selected card and credits assumption. It shows ongoing estimated value (no signup bonus) to avoid promoting excessive spending. The calculator also gains a session-only "What if?" scenario pin with before/now/delta of the best visible estimate; it explicitly refuses to compute a difference across incompatible time horizons or existing wallets. This is a comparison of modeled outcomes, not a savings guarantee. Current scenario may include bonuses depending on horizon. No new ranking or reward math was introduced.

Motion policy: 150–220ms feedback on a changed figure, no fake loading, no number roulette, no confetti or streaks. No movement when prefers-reduced-motion is enabled. Use native controls, announce completed changes rather than every drag tick, keep focus stable, and avoid color-only comparisons. Site should feel like a responsive instrument, not a game about applying for credit.

Next features (not implemented): a personalized purchase-routing cheat sheet with a printable pocket-sized layout; annual-fee renewal decision timeline; a compare-page break-even explorer with caps accurately modeled; per-credit usage switches with a clearly visible assumption summary. Prioritize reusable functionality over ornamental motion; integrate with data-accuracy PR before public release.

Additional QA for Claude: inspect the live statement in both themes and without JS, select cards with long names and negative values, move slider to zero and maximum, change mix and credits, verify the calculator deep link preserves assumptions. Note rounding of individual spending categories to dollars on link transfer. Test scenario pin/replace/clear, no matching cards, changed horizon/wallet, changed leading card, keyboard and screen-reader updates, reduced motion, and phone layouts. The calculator's current engine implementation must be reconciled with PR #10; verify first-year/renewal arithmetic before release. No browser or build tests run in this commit.

## QA pass (2026-12-01)
Merged onto main after the card-accuracy PR (#12); no conflicts, engine tests 17/17, page generator output matches the checked-in pages.
- **Layout:** home, calculator, card, compare and wallet pages at 1440/1024/768/390/320px in light and dark: no horizontal page scroll.
- **Accessibility:** axe-core WCAG 2 A/AA on home, calculator (with a pinned scenario) and a card page in both themes: no violations after the fixes below.
- **Interactions:** value statement matches the engine; $0 and $5,000 spending, negative net, longest card name, credits toggle, calculator deep link (spending, card and credit setting carried over), live-region announcement, keyboard focus, no-JS fallback. Scenario pin/replace/clear, changed leading card, mismatched horizon, no matching cards.
- **Fixed:** site-wide `tabular-nums` made the comma as wide as a digit ("$2 , 068"), so it's removed (the typeface's default figures already align); the wallet count in the calculator failed contrast (muted color at 70% opacity); zero amounts in the value statement showed "−$0" in red.
- **Not done yet:** OG image generator, icons, manifest and `theme-color` still use the previous palette (checklist item 4); extending the ledger to card, compare and wallet pages (item 5).
