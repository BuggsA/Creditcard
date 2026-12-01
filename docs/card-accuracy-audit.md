# Targeted card accuracy review — 2026-12-01

Sources: [Venture X](https://www.capitalone.com/credit-cards/venture-x/), [Capital One travel benefits](https://www.capitalone.com/learn-grow/more-than-money/all-about-venture-x/), [Delta Gold](https://www.americanexpress.com/en-us/account/get-started/deltagold/uncover-your-benefits), [Citi Double Cash](https://www.citi.com/credit-cards/citi-double-cash-credit-card), [Marriott](https://creditcards.chase.com/travel-credit-cards/marriott-bonvoy/boundless), [Discover](https://www.discover.com/credit-cards/cash-back/it-card/), [BofA](https://www.bankofamerica.com/credit-cards/products/cash-back-credit-card/), [Southwest](https://creditcards.chase.com/southwest/plus-credit-card).

Generic spend categories cannot establish merchant brand or quarterly activation eligibility. Exclude rotating bonuses from modeled credits and use conservative generic rates for corrected co-brand cards. Shared cap model assumes steady monthly spending; wallet allocation remains greedy. First-year anniversary benefits excluded; Discover match estimated from modeled rewards, not fixed dollars. Citi purchase APR varies by offer; conservative default excludes it. BofA first-year rate modeled for single cards and wallets. Wallet signup bonuses still do not model overlapping deadlines or actual assigned spend. Generated HTML/OG assets must be rebuilt before deployment; this is a targeted review, not a complete card catalog verification. Point valuations and usable credit amounts remain estimates.

## Second-pass verified fields (2026-12-01)
- [Discover secured](https://www.discover.com/credit-cards/rewards-credit-cards/): 2% combined quarterly gas/dining cap, not rotating 5%; minimum deposit not reverified.
- [Apple Card](https://www.apple.com/apple-card/): Apple Pay 2% conditional; generic spend now conservative 1%.
- [Hilton Aspire](https://www.americanexpress.com/us/credit-cards/card/hilton-honors-aspire/), [Surpass](https://www.americanexpress.com/us/credit-cards/card/hilton-honors-surpass/), [Honors](https://www.americanexpress.com/us/credit-cards/card/hilton-honors/), [Hyatt](https://creditcards.chase.com/travel-credit-cards/world-of-hyatt-credit-card): brand-specific hotel rates excluded from generic hotel estimates.
- [United](https://creditcards.chase.com/travel-credit-cards/united/united-explorer): 3x eligible United purchases; [AA](https://citicards.citi.com/hc/dwk-pdfs/Platinum-Benefits-Overview.pdf): 2x eligible AA purchases, not all flights.
- [Costco](https://www.citi.com/credit-cards/costco-anywhere-visa-card): 5% Costco gas/4% eligible other gas and EV, combined $7k annual cap.
- [Ink Cash](https://creditcards.chase.com/business-credit-cards/ink/cash), [Ink Preferred](https://creditcards.chase.com/business-credit-cards/ink/business-preferred), [BBP](https://www.americanexpress.com/us/credit-cards/business/business-credit-cards/american-express-blue-business-plus-credit-card-amex/): combined cap corrections.
- [BofA Unlimited Cash](https://www.bankofamerica.com/credit-cards/products/unlimited-cash-back-credit-card/): $250 public bonus.
- [Robinhood](https://robinhood.com/us/en/support/articles/robinhood-gold-card-waitlist/): membership cost distinct from card fee; retain conservative new applicant FTF flag.

These are field-level checks, not certification of every offer or benefit. Remaining cards and unverified fields need issuer-by-issuer review. Quarterly caps approximated by annual caps under steady monthly spending. Generic category display must distinguish conservative estimates from conditional advertised rates. Tests and generated pages: see the follow-up below.

## Follow-up: engine, display and tests (2026-12-01)
- The calculator, wallet builder, generated pages and prototypes now share the engine's year-one rules (`CC.firstYearBonus`, `CC.bonusCounts`): Cashback/Miles Match follows the visitor's spending, anniversary-only credits are left out of year one, and `firstYearEarn` rates apply in wallets as well as to single cards.
- Rotating 5% categories are marked `excluded` on the card (listed, never counted) instead of being matched by label.
- `eligibilityNote` is shown with the offer (`CC.offerNotes`), and `balanceTransferApr` in the intro APR line (`CC.introAprText`).
- Regression tests moved to `tests/card-accuracy.test.mjs`, so `node --test tests/*.test.mjs` runs them.
- Static pages and share images rebuilt from the corrected data.
