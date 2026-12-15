# EU Website Compliance & Tech Signals Auditor (5-in-1 · Pay-Per-Event)

Deterministic, zero-LLM batch auditor built for EU web agencies, compliance teams, and AI agents (Apify MCP compatible).

## What It Measures (100% Verifiable Technical Signals)
1. **Pre-Consent Trackers & CMP Signals:** Detects GA/GTM/Meta/TikTok/Hotjar/LinkedIn scripts and checks for common CMP / Consent Mode v2 cues.
2. **WCAG 2.2 / EAA Automated Static Subset:** Checks `<html lang>`, `<title>`, `<h1>`, viewport zoom locks, missing `alt` tags, unlabeled empty buttons, skip links, and accessibility statement links.
3. **EU Merchant Legal Disclosures:** Detects EU VAT / KvK / Trade Register cues, Privacy Policy links, and Terms links.
4. **EU Directive 2023/2673 Withdrawal Cues:** Detects public withdrawal/return link cues on the storefront surface.
5. **EU AI Act Art. 50 Indication + Security/AI Readiness:** Flags chat widgets without visible disclosure cues (`indication_only`), plus HSTS, `/.well-known/security.txt`, and `/llms.txt`.

## Pricing (Pay-Per-Event)
- **$0.025 per audited URL** ($25 per 1,000 websites) — zero subscription required.
- Full agency batch PDF & fix packs available at [https://wcag.dynonode.com](https://wcag.dynonode.com) and [https://aiact.dynonode.com](https://aiact.dynonode.com).

## Important Legal Disclaimer
This Actor provides **technical diagnostic signals only** and is **not** legal advice or official EAA, GDPR, Omnibus, or EU AI Act certification. Automated DOM checks cover roughly 30–40% of WCAG criteria; logged-in checkout/account withdrawal flows cannot be inspected via public crawl.

Built by Toxic Dreams (d/b/a DynoNode, KvK 74716344, NL).
