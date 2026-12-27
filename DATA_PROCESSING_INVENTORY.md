# Data Processing Inventory

## 1. Newsletter subscription
- Data: email, UTM params (campaign, source, medium, landing page, referrer), timestamp
- Purpose: send newsletter, measure acquisition
- Lawful basis: consent (EU), opt-in (US)
- Controller: Mattia Ciuni
- Processor: Cloudflare (hosting), email provider
- Retention: until unsubscribe + suppression record
- Storage: server-side
- International transfers: Cloudflare (US)

## 2. Feedback form
- Data: message, optional name and email
- Purpose: respond to feedback, improve site
- Lawful basis: legitimate interest
- Controller: Mattia Ciuni
- Retention: indefinite (editorial record)
- Storage: server-side (Cloudflare KV/D1)

## 3. Analytics (Google Analytics)
- Data: page views, referrer, session duration, scroll depth (opt-in only)
- Purpose: measure site usage
- Lawful basis: consent
- Storage: Google servers (US)
- Retention: 14 months (GA default)

## 4. Analytics (Umami)
- Data: page views, referrer (cookieless, no personal data)
- Purpose: aggregate site metrics
- Lawful basis: legitimate interest
- Storage: self-hosted or cloud

## 5. Analytics (Microsoft Clarity)
- Data: clicks, scrolls, heatmaps (input masked)
- Purpose: UX improvement
- Lawful basis: consent
- Storage: Microsoft servers (US)

## 6. Personal Mind (local)
- Data: conversations, chat history (IndexedDB)
- Purpose: provide AI Q&A
- Lawful basis: not applicable (local only)
- Storage: visitor's browser only
- International transfers: none (local processing)

## 7. Browser storage
- Cookies: consent preference, analytics opt-in
- LocalStorage: chat messages, preferences
- IndexedDB: Personal Mind conversations
- Cache API: static assets
