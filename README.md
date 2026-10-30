# FinFlow — Ultra-Smooth Offline PWA Financial OS

A mobile-first Progressive Web Application (PWA) for tracking salary, business dividends, recurring utility bills/rent, and peer lending with monthly interest schedule tracking and 4-digit PIN security.

---

## Deploy to Vercel

FinFlow is a 100% client-authoritative SPA and PWA with zero database server dependencies, making it instantly deployable to Vercel.

### Method 1: Git Import (Recommended)
1. Push this project to GitHub / GitLab / Bitbucket.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Vercel will automatically detect `Vite`:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
4. Click **Deploy**. Your app will be live with full offline caching and PWA installability.

### Method 2: Vercel CLI
```bash
npm install -g vercel
vercel
```

---

## Key Features & Capabilities

- **Zero Reseed Guarantee**: Clean blank slate on first launch. Deleted or wiped records never return on refresh.
- **Dual Theme Support**: 1-tap toggle between crisp **Light Mode** (high-contrast white cards, dark typography) and **Midnight Obsidian Dark Mode**.
- **Large & Comfortable Typography**: 14px–16px readable text, 24px–36px bold tabular figures (`font-mono tabular-nums`), and spacious $\ge 48\text{px}$ touch targets.
- **4-Digit Quick PIN Security**: Secure passcode protection with haptic feedback and safe reset options.
- **Recurring Bills & Due Alerts**: Rent, power, gas, broadband, subscriptions with auto-due countdowns and 1-tap "Mark Paid" record generation.
- **Peer Lending Ledger**: Track loans given, remaining balances, monthly interest percentages, payment due dates, and repayment histories.
- **Business Dividends**: Track variable business equity payouts with yield calculations.
- **Interactive Calendar**: Day-by-day financial matrix with income/expense indicator dots and daily cashflow ledgers.
- **Financial Notes Pad**: Task checklist with status progression (To Do $\rightarrow$ In Progress $\rightarrow$ Settled).
- **1-Click Local Backup & Export**: Save complete JSON database to your local device folder or export CSV spreadsheets for Excel/Google Sheets.
- **PWA Offline Mode**: Complete service worker precaching for offline access on the go.
