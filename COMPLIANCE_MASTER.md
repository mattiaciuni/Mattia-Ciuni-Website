# Compliance Master

Last updated: 2026-12-27
Branch: tominds/editorial-excellence
Repository: https://github.com/mattiaciuni/Mattia-Ciuni-Website

## Scope
This document covers the entire website: public pages, admin, API, Personal Mind widget, editorial pipeline, analytics, newsletter, feedback, careers.

## Jurisdictions assessed
- European Union / EEA (GDPR, ePrivacy, EU AI Act, DSA, EAA)
- Italy (Privacy Code, Garante guidance)
- United States federal + state (FTC Act, CCPA/CPRA, state AI laws)
- Mainland China (PIPL, Cybersecurity Law, Data Security Law, Generative AI Measures)

## Data processing summary
- Newsletter: email + UTM params, stored server-side (Cloudflare)
- Feedback: message + optional name/email, stored server-side
- Analytics: Google Analytics (opt-in), Umami (cookieless), Microsoft Clarity (opt-in)
- Personal Mind: runs on visitor device, conversations stored in IndexedDB locally
- No remote conversation database, no hosted vector DB, no remote AI inference

## Technical controls implemented
- Regional policy layer: lib/regional-policy.ts
- Security headers: public/_headers (CSP, HSTS, etc.)
- AI transparency disclosure in SiteRagChat widget
- Privacy rights center: components/PrivacyRightsCenter.tsx
- Legal pages: /privacy, /terms, /cookies, /legal, /ai-transparency, /accessibility
- Cookieless analytics by default; GA and Clarity require consent

## Regulatory release gates
- Mainland China: Personal Mind disabled by default (policyFor("CN"))
- Voice synthesis: disabled by default pending authorization
- Live automated publishing: requires founder approval

## Unresolved legal questions
- Operator legal identity (registered company, address, VAT) not yet verified
- DPO requirement assessment pending
- Mainland China market access requires qualified legal review
- Voice model authorization not documented

## Responsible owner
Mattia Ciuni, Founder & CEO of ToMinds
