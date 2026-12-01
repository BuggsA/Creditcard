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
