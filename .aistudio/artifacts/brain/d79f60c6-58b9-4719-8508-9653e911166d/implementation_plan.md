# FinFlow 2.0: Professional Financial OS, Task Suite & Liquidity Engine

A production-grade upgrade addressing document persistence reliability, contextual workflows, advanced accounting cycles (month-end salary rollover and prior-month unspent cash carry-forward), 72-hour liquidity shortfall safeguards, general task/to-do checklists in Notes, universal legacy JSON backup import, and lending repayment tenure tracking.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural decisions have been incorporated into this revised plan:
> - **Previous Month Cash Rollover (Opening Balance)**: Leftover/unspent cash from the previous month is automatically calculated and carried forward as the opening liquidity for the new month, with a quick one-tap reconciliation adjustment if physical cash in wallet differs.
> - **Month-End Salary Allocation**: Salary credited on the last working day of Month $M$ (e.g., Oct 31) is recognized as the operational income for Month $M+1$ (November), matching standard payroll and personal budgeting reality.
> - **Combined Opening Capital Pool**: Total starting liquidity for Month $M+1$ clearly displays: `Unspent Cash from Previous Month + Last Month Salary Credit = Total Starting Budget`.
> - **Contextual Plus Button (+)**: The primary floating action button (+) dynamically triggers the specific record creation flow for the currently active tab (Bills $\rightarrow$ New Bill, Lending $\rightarrow$ New Loan, Vault $\rightarrow$ Upload Document, Notes $\rightarrow$ New Task / To-Do, Overview/Calendar $\rightarrow$ New Transaction).
> - **72-Hour Liquidity Shortfall Warning**: High-priority modal alert and persistent warning banner when upcoming deductions in the next 3 days exceed currently available liquid funds.
> - **Notes & Versatile To-Do / Task Suite**: Expanding Notes beyond financial memos to include general daily tasks, interactive to-do checklists (complete/incomplete toggle, due dates, priority tags, and progress bars).
> - **Universal JSON Backup Importer**: Robust multi-version parser supporting both legacy/historical export formats and current schemas, routing vault files directly to IndexedDB to eliminate `QuotaExceededError`.
> - **Lending Repayment History & Tenure Tracker**: Detailed payment ledger per loan with elapsed time counters ("Last payment made 8 days ago", "Loan active for 3 months 12 days", and repayment progress).

---

## 1. Overview & Core Concept

FinFlow is an offline-first financial operating system. This comprehensive upgrade solves operational pain points and enhances daily productivity:

1. **Prior-Month Cash Rollover & Opening Balance Engine**: Automatically carries forward surplus liquidity from the prior month into the current month's operating pool, ensuring leftover cash is never lost or ignored.
2. **Month-End Salary Rollover Engine**: Recognizes salaries received at the close of the month as next month's operating budget, preventing false month-end surpluses and next-month artificial deficits.
3. **IndexedDB Document Vault**: Moves heavy file storage (PDFs, receipts, identification) out of restricted 5MB `localStorage` into unlimited browser IndexedDB so documents never disappear on reload.
4. **Context-Sensitive Quick Action (+)**: The floating '+' button automatically opens the creation modal relevant to the page you are currently viewing.
5. **72-Hour Liquidity & Deduction Guard**: Proactively monitors obligations due in the next 3 calendar days, alerting the user with an itemized deficit modal and persistent banner if liquid cash is insufficient.
6. **Universal Notes & Daily To-Do Task Manager**: Notes becomes a complete personal task center with to-do checklists, priority levels, due dates, completion percentages, and category filtering (Tasks, General, Financial, Shopping, To Pay).
7. **Resilient Multi-Version JSON Importer**: Supports importing older backup files with varying schemas, normalizes legacy keys, and writes large binary data safely into IndexedDB without browser crashes.
8. **Lending Payment History & Duration Metrics**: Full chronological repayment records for each loan, displaying how long the loan has been active, days since last installment, and repayment velocity.
9. **Typographic Polish & Modern Brand Identity**: Fixes truncated status pills (`"due today"` showing as `"du"`) and adds a bespoke FinTech SVG logo and PWA icon suite.

---

## 2. User Experience & Visual Design

### A. Opening Liquidity & Prior-Month Cash Rollover
- **Monthly Opening Pool Card**:
  - Breakdown widget at the top of the monthly overview:
    - *Unspent Cash Rollover (from Previous Month)*: ₹A (calculated from prior month's net surplus, with an edit/reconcile pencil icon).
    - *Month-End Salary Rollover*: ₹B (e.g., Oct 31 credit available for Nov).
    - *Total Starting Liquidity*: ₹(A + B).
- **Cash Reconciliation Modal**: Allows the user to fine-tune the exact starting physical cash on hand for the month if cash expenses or bank interest caused small variances.

### B. Contextual Smart Action (+)
- **Overview & Calendar**: Opens Quick Transaction modal (Income/Expense).
- **Bills Tab**: Opens "Add Recurring Commitment / Salary / EMI" modal.
- **Lending Tab**: Opens "Add Peer Loan / Business Investment" modal.
- **Vault Tab**: Triggers file picker and "Upload Emergency Document" dialog.
- **Notes Tab**: Opens "Add Note or To-Do Task" modal with task type selector.
- The button tooltip and icon dynamically reflect the active view's action.

### C. 72-Hour Liquidity Guard & Shortfall Modal
- **Shortfall Modal**: If total deductions in the next 3 days exceed liquid cash:
  - High-visibility amber/rose modal highlights: Upcoming Deductions (₹X), Available Balance (₹Y), and Shortfall Deficit (₹Z).
  - Itemized schedule of commitments due in 1, 2, and 3 days.
  - One-click actions: "Add Inflow / Top Up", "Reschedule Due Date", or "Dismiss".
- **Persistent Header Banner**: Sticky warning indicator on the dashboard summarizing 3-day obligations and status.

### D. Notes & Versatile Daily To-Do Task Suite
- Switchable views: **All Notes & Tasks**, **To-Do Checklists**, **Financial Notes**, and **General Ideas**.
- Interactive checklist items with instant checkbox toggle (`[✓] Done`), strike-through styling, and completion counter (e.g., "4 of 6 completed").
- Priority badges: High (Rose), Medium (Amber), Low (Emerald).
- Due date chips with overdue and due-today color highlights.

### E. Universal Multi-Version JSON Backup Importer
- Accommodates legacy backup formats (e.g., top-level vs. nested `data`, legacy field aliases like `loans` vs `peerLoans`).
- Safely decouples binary document data and streams it into IndexedDB, avoiding `localStorage` quota errors.
- Comprehensive import summary modal displaying exact counts of restored items.

### F. Lending Payment Ledger & Tenure Metrics
- For every active and completed loan:
  - **Tenure Duration Chip**: "Active for 4 months, 18 days" or "Closed in 45 days".
  - **Last Payment Recency**: "Last payment received 5 days ago" with status coloring (Green for <15 days, Amber for 15-30 days, Red for >30 days).
  - **Payment History Drawer**: Expandable timeline listing every repayment (date, amount, principal vs interest, notes, receipt reference).
  - **Add Repayment Action**: Simple modal to log partial or full repayments with instant tenure updates.

### G. Typographic Hierarchy & Brand Assets
- Fixes `due today` badge truncation with `whitespace-nowrap shrink-0` and balanced flex containers.
- Replaces rigid fixed widths with fluid responsive auto-fit layouts.
- Bespoke FinTech continuous loop geometric logo in `public/icon.svg` and TopBar.

---

## 3. Key Product Decisions & Trade-Offs

- **Automatic Prior-Month Cash Rollover with Manual Reconciliation Override**:
  - *Chosen Approach*: Default the opening balance of Month $M$ to `Sum(Inflows up to Month M-1) - Sum(Outflows up to Month M-1)`. Allow users to override or enter a manual opening cash adjustment for any month.
  - *Why*: In standard accounting, opening cash is simply closing cash from the prior period. However, real-world users occasionally have unaccounted pocket cash or bank adjustments; allowing a one-tap reconciliation ensures 100% accuracy without forcing tedious fake transactions.
- **Salary Timing Logic**:
  - *Chosen Approach*: Identify recurring items marked `category === 'salary'` with `isLastWorkingDay === true`. The cashflow calculation engine credits this amount to Month $M+1$ operating balance while keeping the audit record date on the actual deposit day.
  - *Why*: Receiving salary on October 31st pays for November's bills; treating it as October spending money leaves November showing an artificial deficit.
- **IndexedDB for Emergency Vault**:
  - *Chosen Approach*: Use IndexedDB via a lightweight native promise wrapper for vault documents, while keeping transaction metadata in fast `localStorage`.
  - *Why*: Standard `localStorage` has a strict 5MB limit. Storing 2-3 Base64 PDFs or driving license images instantly throws `QuotaExceededError`, causing silent data loss on reload. IndexedDB supports hundreds of megabytes safely offline.
- **Unified Task & Note Data Model**:
  - *Chosen Approach*: Extend `FinancialNote` with optional `isTodo`, `checklist: { id, text, completed }[]`, `dueDate`, `priority`, and `status`.
  - *Why*: Allows users to keep simple daily to-dos, shopping lists, and reminder checklists side-by-side with financial investment memos without needing an external app.
- **Backward-Compatible Importer Schema Normalization**:
  - *Chosen Approach*: Implement a schema translation layer in `storage.ts` that detects legacy keys (`loans`, `reminders`, `todos`), applies defaults, and routes binary documents to IndexedDB.
  - *Why*: Guarantees that users with old exported JSON files can restore their full history without errors.

---

## 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────┐
│                      App Container                     │
│  ┌──────────────────┐               ┌───────────────┐  │
│  │    TopBar.tsx    │               │  BottomNavBar │  │
│  │ [Brand Logo/PWA] │               │ [Context (+)] │  │
│  └─────────┬────────┘               └───────┬───────┘  │
│            │                                │          │
│            ▼                                ▼          │
│  ┌──────────────────────────────────────────────────┐  │
│  │                    Active View                   │  │
│  │  - Dashboard: Cash Rollover & 72h Liquidity Guard│  │
│  │  - Bills: Monthly Commitments & Rollover Salary  │  │
│  │  - Calendar: Visual Dues & Schedule Matrix       │  │
│  │  - Lending: Payment Ledger & Elapsed Tenure      │  │
│  │  - Vault: IndexedDB Emergency Documents          │  │
│  │  - Notes: Financial Memos & Interactive To-Dos   │  │
│  └──────────────────────────┬───────────────────────┘  │
└─────────────────────────────┼──────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              ▼                               ▼
    ┌────────────────────┐         ┌────────────────────┐
    │    localStorage    │         │     IndexedDB      │
    │  - Transactions    │         │  - Vault Documents │
    │  - Recurring Items │         │  - High-res Files  │
    │  - Peer Loans      │         │  - Binary Blobs    │
    │  - Tasks & Notes   │         │  (Unlimited Quota) │
    │  - Settings & PIN  │         └────────────────────┘
    │  - Monthly Balance │
    │    Adjustments     │
    └────────────────────┘
```

### Execution Steps:
1. **Prior-Month Cash Rollover & Opening Balance Engine**:
   - Compute cumulative closing balance from prior months.
   - Support optional manual monthly opening cash adjustments in settings/storage.
   - Display starting operating liquidity (`Unspent Cash Rollover + Last Month Salary`).
2. **IndexedDB Vault Engine (`src/utils/vaultDb.ts`)**:
   - Create native promise-based IndexedDB utility for document storage with automatic migration from localStorage.
3. **Universal Multi-Version JSON Importer (`src/utils/storage.ts`)**:
   - Rewrite `importFullBackup` and `exportFullBackup` to handle legacy schemas and async IndexedDB documents safely.
4. **Data Model Enhancements (`src/types/finance.ts`)**:
   - Add To-Do checklist fields (`isTodo`, `checklist`, `dueDate`, `priority`) and Lending repayment records (`repayments: LoanRepayment[]`, `createdAt`, `lastPaymentDate`).
5. **Notes & To-Do Task Suite (`src/components/NotesTrackerView.tsx`)**:
   - Build task checklists, checkbox toggling, priority tags, due date tracking, and tab filters.
6. **Lending Payment History & Tenure Tracker (`src/components/LendingDividendsView.tsx`)**:
   - Build repayment history drawer, days-since-last-payment chip, and loan tenure calculations.
7. **Salary Rollover Engine & 72-Hour Liquidity Guard (`src/components/DashboardView.tsx`)**:
   - Implement 3-day deduction calculations, warning modal, sticky alert banner, and last-working-day salary rollover.
8. **Contextual Action Dispatcher (`src/components/BottomNavBar.tsx` & `src/App.tsx`)**:
   - Wire floating '+' button to open view-specific creation modals for all tabs.
9. **Typographic Fixes & Brand Assets**:
   - Fix `"due today"` badge truncation and generate crisp SVG/PNG icons in `public/`.
10. **Build & Quality Assurance**:
    - Run full compilation and lint verification.
