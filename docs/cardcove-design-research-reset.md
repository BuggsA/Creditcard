# CardCove design research — reset, December 1, 2026

**Decision status:** Owner feedback is that the redesign in PR #11 looks more generic than the original. This document supersedes the previous visual direction for future design work. Do not merge the redesign as an approved design. Preserve the original main-branch UI as the comparison baseline. The functional experiments may be reviewed separately; no assumption that the owner accepts them. No production code changes in this research pass.

## Research findings and references

- Nielsen Norman Group, [AI Prototyping in Real Design Contexts](https://www.nngroup.com/articles/ai-prototyping/): generic outputs recur when specific visual constraints are absent. Implication: an instruction such as "make this premium, playful, and unique" is insufficient.
- [The New Yorker, The A.I.-Design Aesthetic That's Taking Over the Internet](https://www.newyorker.com/culture/infinite-scroll/the-ai-design-aesthetic-thats-taking-over-the-internet), June 24, 2026: documents recognizable recurring AI visual conventions. Commentary, not a reliable detection test.
- Anthropic, [Harness design for long-running apps](https://www.anthropic.com/research/harness-design-long-running-apps), March 24, 2026: reports better subjective design results with critique criteria that penalize generic output and iterative evaluation. Implication: separate design generation from review; owner judgment is decisive.
- [Design Behaviour and Interface Consistency in Generative No-Code Tools](https://www.mdpi.com/2073-431x/15/4/238), 2026: review of how generative tools make implicit design decisions; prior work tends to emphasize productivity and workflow, rather than detailed aesthetic evaluation.
- [CardPairing](https://cardpairing.com/), [Poiiints](https://www.getpoiiints.com/), [CardPilot](https://cardpilot.cc/): direct competitors describe independent credit card matching, rewards optimization, or personalized value. These are not enough on their own to set CardCove apart. This is a review of public product descriptions, not a complete competitive audit.
- [Bartosz Ciechanowski — Mechanical Watch](https://ciechanow.ski/mechanical-watch/): use subject-specific, manipulable diagrams to explain how things work, rather than decorative animations.
- [Nicky Case](https://ncase.me/): recognizable authorial voice and interactive experiments; personal brand through perspective rather than a fabricated corporate persona.
- [The Measure of a Plan](https://themeasureofaplan.com/about/): independent, creator-led free personal finance tools with a clear mission and no sign-up requirement.
- [Bret Victor — Explorable Explanations](https://worrydream.com/ExplorableExplanations/), March 10, 2011: design a way to investigate the assumptions underlying a claim directly.

Sources accessed December 1, 2026. Website text and repo source inspected; live credit.loopi.sh was inaccessible to the web retrieval tool and no screenshot-based visual comparison was completed. Do not present these observations as usability testing.

## Critique of PR #11

The original CardCove has a compact C-and-card mark, native controls, custom card illustrations, contours, a day/night cove toggle, and a dense calculation table. These are useful existing assets. The proposed "independent card ledger" treatment overlays another familiar design template: a large editorial headline, warm cream, forest green, brass, a mock receipt, and rigid section styling. It is not sufficiently tied to how CardCove works. The rejected palette and hero should not be the baseline for subsequent work. Do not assume any replacement palette is approved.

## Proposed direction: a personal project with a purpose-built tool

- The landing page should be useful before it asks someone to click a CTA. Prefer a small introduction and a working tool over an oversized brand manifesto.
- Build a recognizable interaction from the problem, not a metaphor (no faux bank statement, no generic bento showcase). Existing card art, category icons, calculation engine and contours give raw material for a genuinely specific interaction.
- Make authorship real: add a concise creator note in the owner's actual words, a link to the real repository and maintainer profile if the owner wants public attribution, transparent methodology, source links, an honest change log and a correction link. Never invent biography, financial credentials, user counts, quotes, endorsements or verification claims. Ask the owner for approved language when needed.
- Keep reusable standard controls when they work. The objective is originality where it helps, not unusual UI everywhere.
- Never encourage more credit applications or spending through celebrations, scoring or addictive patterns. Emphasize spending already planned, tradeoffs, and ability to decline a card.

## Two prototypes to evaluate (not yet implemented or approved)

A. Tool-first homepage — "Where should my next dollar go?"
Retain original theme, wordmark, type and card art. Compress the intro into one factual sentence and open immediately on a wallet routing map. Show existing seven category amounts on the left; on the right, card destinations and the share of spending each earns. Select a category to expose actual rate, cap, eligible merchant conditions and fallback card. Adjust the monthly amount and see lines and allocations change. Use walletRewards only after the accuracy branch and calculator integration have been validated; no independent approximation of issuer rules. Provide a table equivalent, keyboard access, and a usable non-drag interface. Don't hide estimated net annual value or fees. Start with a small representative example with exact labels and no promise of returns.

B. Personal project index — "I built a calculator to answer a question."
Use a compact title and an owner-approved note explaining why the project exists; three real entry points (which card to use, which card to keep, which card to add) with a miniature working comparison, direct links to methodology and source corrections, recent maintenance notes. Use authentic language; do not fabricate first-person backstory or new branding. Let the calculator remain a fast standalone destination. A and B should differ in composition and interaction, not just color.

## Signature interaction spec (prototype A)

Spending category -> allocation edges -> card -> reward breakdown. Selecting groceries highlights only groceries and its destinations, explains where the spend cap is reached and which card receives excess. A line width represents annual dollars allocated, not reward value. Labels identify rates and annual reward dollars. Distinguish base and conditional rates; don't silently assume portal, merchant, membership or payment-method eligibility. No combined-fee double counting. If there is no wallet, explain the example and let users choose cards. Use SVG or CSS native elements, semantic controls, and a text/table fallback. Mobile: vertically stacked categories and allocations; no horizontal drag necessary. Motion: short transitions on allocation changes, never animate the initial numbers from zero; honor reduced motion. No confetti, autoplay, or movement unrelated to an actual action.

## Anti-template review gate

For each prototype, capture actual browser screenshots at 1440, 1024, 390 and 320 pixels in both themes. Compare side-by-side with the original main baseline and review a short screen recording of a meaningful task. Do not merge a proposal simply because it looks "polished."
1. If the logo is removed, is the interaction still recognizably about CardCove?
2. Can a visitor do something useful within a few seconds, without reading marketing claims?
3. Is the layout shaped by credit card economics, rather than reusable marketing sections?
4. Does the interface clearly identify where values come from and what assumptions are uncertain?
5. Does a real human voice appear without fabricated biography or marketing jargon?
6. Are keyboard, mobile, contrast, reduced-motion, and performance tested?
7. Is every animation tied to a user action or a real state change?

Present the two variants and original to the owner before committing a new visual system. Use their reactions to define specific preferences; don't tell them that a color or font is inherently "ownable." Keep accuracy PR #10 independent, and do not deploy the rejected redesign. Functional features from #11 require separate review and testing.
