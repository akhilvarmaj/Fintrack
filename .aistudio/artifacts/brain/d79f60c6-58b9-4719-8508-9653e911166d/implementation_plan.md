# FinFlow — Ultra-Smooth Offline PWA Financial OS

An ultra-responsive, mobile-first progressive web application (deployable to Vercel and static hosting) designed for tracking multi-stream income (salary, variable business dividends), recurring commitments (rent, subscriptions, utilities with automated due reminders), and private peer lending with interest schedule tracking, secured by a 4-digit PIN lock and rich offline local backup capabilities.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The following product and design choices were clarified and will guide the implementation:

- **Aesthetic Direction**: **Modern Neon Obsidian** with glowing 3D tactile buttons, rich dark charcoal/obsidian surfaces (`#090D16`), deep neon accents (emerald for income, cyan for dividends, amber/coral for bills, electric violet for lending), crisp hairline glass borders, and smooth spring animations.
- **Security Lock**: **4-digit Quick PIN passcode** with instant numeric keypad, haptic/tactile feedback on tap, auto-lock on blur/idle, and a toggleable privacy screen concealing account balances when in public.
- **Default Currency Format**: **Indian Rupee (INR ₹)** with standard Indian numbering system (`₹1,50,000`, `₹12.50 L`, `₹1.20 Cr`), plus an active in-app currency selector (`₹ INR`, `$ USD`, `€ EUR`, `£ GBP`, `¥ JPY`) for on-the-fly toggling.
- **Deployment & Architecture**: 100% client-first PWA architecture with Service Worker caching (`vite-plugin-pwa`), IndexedDB / LocalStorage persistence, zero server locks, and 1-click single-file JSON backup + CSV export that makes it instantly deployable to Vercel without server infrastructure.

---

## 1. Overview & Core Concept

### What It Does
FinFlow gives complete visibility and peace of mind over complex personal cash flows:
1. **Multi-Source Income Logging**: Regular fixed salary paired with variable business dividends (with yield tracking and company tags).
2. **Recurring Expenses & Smart Reminders**: Rent, subscriptions, utility bills with frequency configuration (monthly, quarterly, annual), due date countdowns, overdue warnings, and 1-tap "Mark as Paid" record generation.
3. **Peer Lending & Loan Repayments Tracker**: Track capital lent to friends, relatives, or business entities, expected interest rate (monthly/annual), scheduled repayment dates, interest collected history, and overdue interest flags.
4. **Interactive Financial Calendar**: Visual month/week calendar marking income credits (green badges) and expense debits (amber/coral badges) on their exact calendar dates, enabling users to see daily net cashflow at a glance.
5. **Notes & Action Items Tracker**: Built-in financial scratchpad & checklist with status progression (To Do, In Progress, Settled), attachments/tags, and date linkage.
6. **Local Backup & Export**: 1-click full JSON backup download and restore, plus clean CSV exports for spreadsheet analysis.

### Target Audience & Persona
Busy individuals, investors, and freelancers who juggle fixed salary, passive dividend streams, and informal peer loans, needing an offline-first mobile app that prevents missed bill payments and overdue loan interest.

---

## 2. User Experience & Visual Design

### Key User Flows

```
[ Quick PIN Unlock ] ──► [ Real-Time Dashboard (Balance, KPI Rings, Due Alerts) ]
                               │
       ┌───────────────────────┼────────────────────────┐
       ▼                       ▼                        ▼
[ Quick Add Modal ]    [ Calendar Cashflow ]     [ Peer Lending Ledger ]
 - Salary / Dividend    - Day-by-Day Net Flow     - Borrowers & Principal
 - Bill / Expense       - Due Date Markers        - Monthly Interest Dates
 - Loan Given / Paid    - Date Filtered Feed      - Overdue Payment Flags
       │                       │                        │
       └───────────────────────┼────────────────────────┘
                               ▼
     [ Notes Tracker ] & [ Settings / Backup & Export / Currency Switcher ]
```

1. **Unlock Screen**: Minimalist 4-digit PIN screen with glowing tactile digits, error shake vibration, and secure session management.
2. **Dashboard Hub**:
   - **Hero Net Worth / Available Balance Card**: Holographic obsidian card with 3D elevation, Indian Rupee formatting (`₹ Lakh/Crore`), and instant balance hide/show toggle.
   - **Urgent Action Carousel**: Sticky reminder banner for bills or loan interest payments due within the next 7 days, with direct 1-tap "Mark Paid" actions.
   - **Category Distribution & Cash Flow**: Fluid donut breakdown and visual income vs. expense progress bar.
   - **Recent Transactions Stream**: Interactive tap rows with category icons, date tags, and swipe/tap for edit/delete.
3. **Dedicated Modules**:
   - **Recurring Bills & Utilities Tab**: Filter by Pending, Paid, or Overdue. Shows next payment date, auto-reminder badge, and amount.
   - **Business Dividends & Peer Lending Tab**: Track borrowers, principal, interest percentage, expected monthly payment day, and repayment logs.
   - **Cash Flow Calendar View**: Full monthly calendar grid showing daily income/expense dots, selected date detail panel, and upcoming cashflow projections.
   - **Financial Notes & Progress**: Kanban/checklist for pending financial tasks (e.g. "Follow up with Rahul for June interest", "Submit utility meter reading") with status tags.
   - **Settings & Data Vault**: In-app PWA install trigger, 1-click JSON backup to device folder, JSON import restore, CSV export, PIN reset, and currency picker.

### Visual Identity & Theme (Modern Neon Obsidian)
- **Canvas (`60%`)**: Pure obsidian charcoal (`#090D16` / `#0D111D`).
- **Surfaces (`30%`)**: Translucent smoked glass cards (`rgba(17, 24, 39, 0.7)`) with 1px hairline neon borders (`rgba(255, 255, 255, 0.08)` and active accent glow).
- **Accents (`10%`)**:
  - Income & Positive Cashflow: Neon Emerald (`#10B981`, `#059669`).
  - Dividends & Investments: Electric Cyan (`#06B6D4`, `#0891B2`).
  - Recurring Bills & Urgent Reminders: Vivid Coral/Amber (`#F59E0B`, `#EF4444`).
  - Loans & Lending: Hyper Violet (`#8B5CF6`, `#7C3AED`).
- **Tactile 3D Buttons**: Custom button micro-styles with bottom-shadow bevel depth (`shadow-[0_4px_0_0_rgba(...)] active:translate-y-1 active:shadow-none transition-all duration-150`), glowing radial gradients, and smooth spring feedback on tap.
- **Typography**: Clean, geometric neo-grotesque sans (`Outfit` / `Plus Jakarta Sans`) paired with tabular figures (`font-mono tabular-nums`) for currency amounts.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Client-Authoritative Local Persistence with JSON/CSV Portability**
  - *Chosen Approach*: Store all transactions, recurring schedules, loan ledgers, and notes in structured client storage (LocalStorage / IndexedDB with automatic schema migrations), with complete JSON import/export and CSV download.
  - *Why*: Allows zero-friction deployment to Vercel as a static PWA without database hosting costs, operates 100% offline on mobile, and gives the user total privacy over their financial data.
  - *Alternatives Considered*: Cloud Firestore (rejected because user requested local backup to folder and seamless Vercel deployment with offline-first guarantees).

- **Decision 2: 4-digit PIN with Instant Lockout & Session Cache**
  - *Chosen Approach*: Encrypted 4-digit PIN stored in browser storage. Fast numeric keypad with tactile animations and option to change PIN in Settings.
  - *Why*: User explicitly confirmed 4-digit Quick PIN passcode; provides swift access on mobile without cumbersome password forms.

- **Decision 3: Indian Rupee (INR) Formatting with Lakhs & Crores**
  - *Chosen Approach*: Implement a custom formatting engine for `en-IN` (`₹1,50,000`, `₹12.50 L`, `₹1.50 Cr`) while allowing users to toggle between compact notation and full expanded notation, with secondary support for USD/EUR/GBP.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```
┌────────────────────────────────────────────────────────────────────────┐
│                         FinFlow PWA Container                          │
├────────────────────────────────────────────────────────────────────────┤
│  Service Worker (vite-plugin-pwa) ──► Asset & Data Cache (Offline)     │
│  Security Layer (PIN Authenticator & Session Manager)                  │
├────────────────────────────────────────────────────────────────────────┤
│                         Core UI Shell Layout                           │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │ Top App Bar (Title, Currency Switcher, Privacy Shield, PWA CTA)  │  │
│  ├──────────────────────────────────────────────────────────────────┤  │
│  │ Active View Viewport:                                            │  │
│  │   ├─ 1. DashboardView (Hero Card, Urgent Dues, KPI Rings, Stream) │  │
│  │   ├─ 2. RecurringBillsView (Utilities, Rent, Subs, Mark Paid)    │  │
│  │   ├─ 3. LendingDividendsView (Loans Given, Interest Due, Yield)  │  │
│  │   ├─ 4. CalendarView (Month Matrix, Day Net Cashflow, Due Dots)  │  │
│  │   ├─ 5. NotesTrackerView (Checklists, Progress, Due Follow-ups)  │  │
│  │   └─ 6. SettingsView (Data Backup/Import, CSV Export, PIN Change)│  │
│  ├──────────────────────────────────────────────────────────────────┤  │
│  │ Fixed Bottom Navigation Bar (5 Primary Thumb Tabs + Floating CTA)│  │
│  └──────────────────────────────────────────────────────────────────┘  │
├────────────────────────────────────────────────────────────────────────┤
│                       State & Data Storage Layer                       │
│  - Storage Engine (localStorage / IndexedDB wrapper with versioning)  │
│  - Mock Seed Generator (pre-populated with realistic initial records)  │
│  - Reminder Engine (calculates overdue & upcoming bills / interest)    │
│  - Export / Import Manager (Blob JSON download, JSON parse & CSV)     │
└────────────────────────────────────────────────────────────────────────┘
```

### Data Entities & Schema
- `Transaction`: `id`, `type ('income' | 'expense')`, `category ('salary' | 'dividend' | 'loan_interest' | 'rent' | 'utility' | 'subscription' | 'other')`, `amount`, `title`, `date`, `notes`, `recurringId?`, `loanId?`.
- `RecurringItem`: `id`, `title`, `category ('rent' | 'utility' | 'subscription' | 'other')`, `amount`, `frequency ('monthly' | 'quarterly' | 'yearly')`, `dueDay` (1–31), `autoReminderDays` (e.g. 3 days before), `lastPaidDate`, `status ('active' | 'paused')`.
- `LoanRecord`: `id`, `borrowerName`, `principalAmount`, `interestRatePercent`, `ratePeriod ('monthly' | 'annual')`, `startDate`, `monthlyInterestDay` (1–31), `interestDueAmount`, `status ('active' | 'cleared')`, `repaymentHistory: { id, date, amount, type: 'interest' | 'principal' }[]`.
- `DividendRecord`: `id`, `companyOrBusinessName`, `investmentAmount`, `payoutMonthYear`, `dividendAmount`, `notes`.
- `FinancialNote`: `id`, `title`, `content`, `status ('todo' | 'in_progress' | 'settled')`, `dueDate?`, `priority ('low' | 'medium' | 'high')`, `updatedAt`.
- `AppSettings`: `pin`, `isPinEnabled`, `currency ('INR' | 'USD' | 'EUR' | 'GBP')`, `isPrivacyMode`, `lastBackupTimestamp`.

---

## 5. Implementation Steps (Planned for Execution Turn)
1. Configure PWA plugins (`vite-plugin-pwa`), app manifest, apple touch icons, and service worker registration.
2. Build storage layer, seed dataset (realistic salary, dividend streams, loans with interest, rent & utility bills).
3. Build 3D glowing pop-up button design system and Neon Obsidian dark theme styles in Tailwind.
4. Implement PIN lock screen and session guard.
5. Build Dashboard with animated metric cards, balance shield, and quick-add modal.
6. Build Recurring Bills & Utilities tracker with automated due reminders and 1-tap payment logger.
7. Build Peer Lending & Dividend tracking module with repayment schedules and interest date trackers.
8. Build interactive Month/Week Financial Calendar with income/expense day badges.
9. Build Notes & Financial Task Tracker with progress state toggles.
10. Build Backup & Export suite (JSON backup download, JSON restore, CSV export) and Settings.
11. Run `compile_applet` and verify zero errors.
