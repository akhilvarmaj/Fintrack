# Money Borrowed (Debt Tracker) & Net Position Architecture

Complete personal debt tracking system enabling users to record money borrowed from individuals or institutions, set promised return dates, log partial and full repayments, receive return reminders via persistent alerts and calendar markers, and safeguard cash liquidity through 72-hour deficit warnings.

### User Review & Critical Decisions

> [!IMPORTANT]
> The following architectural and user experience decisions have been aligned based on your feedback:

- **Dedicated Sub-Tab Navigation**: In the **Lending & Debts** section, a smooth 3-way toggle will allow switching between **Money Lent (Receivables)**, **Money Borrowed (Payables & Debts)**, and **Dividends & Growth**.
- **Proactive Return Reminders**: Borrowed debts approaching their due date will trigger **prominent warning banners** in the Dashboard, **date badges in the Financial Calendar**, and will be factored directly into the **72-Hour Liquidity Deficit Guard** if liquid funds fall short.
- **Crystal-Clear Financial Position (Enhancement)**: A simple **Net Position Card** showing *Total Lent (Receivable)* vs. *Total Borrowed (Payable)* with a net balance indicator, eliminating any confusion about personal liability.
- **Automated Cashflow Sync**: When adding a new debt or logging a repayment, an optional 1-tap checkbox automatically logs the transaction into your cash wallet so you don't have to record it twice.

---

### 1. Overview & Core Concept

- **What It Does**: Provides a dedicated, full-featured debt tracker for money borrowed from friends, family, colleagues, or lenders. Tracks **who** you borrowed from, **when** you took the money, **when** you must return it, interest terms (defaults to 0% interest for personal loans), partial/full return payments with dates, and overdue status.
- **Target Persona**: Individuals who frequently borrow and lend money among friends, family, or business associates and need a reliable record to prevent missed return dates, strained relationships, or cash crunches.
- **Key Value**: Guarantees peace of mind by tracking exact borrowed balances, history of repayments made over time, days remaining until due, and ensuring money is available when repayments are due.

---

### 2. User Experience & Visual Design

#### Key User Flows

1. **Viewing & Switching Tabs**:
   - Navigate to the **Lending** tab in the bottom bar.
   - At the top, see the switch: **"Money Lent"** (money others owe you) | **"Money Borrowed"** (money you owe others) | **"Dividends"**.
   - The top banner summarizes: *Total Borrowed Principal*, *Total Returned*, and *Outstanding Debt Balance*.
   - A **Net Position Indicator** shows at a glance whether you are overall in surplus or net liability across personal loans.

2. **Logging Borrowed Money**:
   - Tap "+ Borrowed Money" (or the dynamic floating **+** button when on the Borrowed tab).
   - Enter **Lender Name**, **Phone Number (optional)**, **Amount Borrowed**, **Date Borrowed**, **Promised Return Date**, **Interest % (0% default)**, and **Notes/Purpose**.
   - Checkbox: *"Add borrowed amount to current wallet cash balance"* (automatically creates an income transaction).

3. **Logging Repayments to Lender**:
   - Tap "Return Money" on any active debt card.
   - Enter **Amount Returned**, **Payment Date**, **Payment Method (UPI, Cash, Bank Transfer)**, and **Notes**.
   - The card instantly updates the remaining balance, logs the repayment in the history drawer with exact days elapsed, and celebrates with confetti if fully settled.

4. **Reminders & Liquidity Safeguards**:
   - **Dashboard 72-Hour Liquidity Warning**: If a debt return date falls within the next 3 days and the cash in your wallet is less than the required repayment, a high-priority warning banner and alert modal fire.
   - **Financial Calendar**: A distinct amber/rose debt return badge appears on the agreed return date. Clicking the day displays the debt details and repayment options.

#### Visual Styling & Layout Tokens
- **Tab Segmented Control**: `bg-slate-100 dark:bg-slate-800` pill container with active indigo/rose elevation.
- **Debt Card Accents**: Rose/amber badges (`bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-900`) to visually distinguish money you owe from money owed to you (emerald/teal).
- **History Drawer**: Clean timeline showing each repayment with relative time tags ("Paid 5 days ago", "Paid ₹5,000 on Oct 12").

---

### 3. Key Product Decisions & Trade-Offs

- **Debt vs. Lent Separation**:
  - *Chosen Approach*: Kept within the unified "Lending & Debts" screen under a top toggle rather than cluttering the 5-item bottom navigation bar.
  - *Why*: Preserves mobile ergonomics (thumb-friendly 5 bottom tabs) while grouping all counterparty obligations together.
- **Debt Integration into Cashflow & 72-Hour Deficit Guard**:
  - *Chosen Approach*: Debts due within 3 days are merged into the 72-hour liquidity scanner alongside recurring expenses and interest obligations.
  - *Why*: A debt due tomorrow is a hard cash obligation. If cash is insufficient, the user must be alerted immediately.
- **Backup & Portability**:
  - *Chosen Approach*: `DebtRecord` is included in the universal JSON export and legacy import schemas in `storage.ts` with backwards compatibility.

---

### 4. Technical Architecture & Data Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                      FinFlow PWA Core                       │
└──────────────────────────────┬──────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
┌───────────────────────┐             ┌───────────────────────┐
│     App.tsx State     │             │ IndexedDB & Storage   │
│ - debts: DebtRecord[] │ ◄─────────► │ - finflow_debts_v3    │
│ - loans: LoanRecord[] │             │ - Universal JSON sync │
│ - cash: Balance math  │             │ - IndexedDB Vault     │
└───────────┬───────────┘             └───────────────────────┘
            │
            ├─────────────────────────────────────────┐
            ▼                                         ▼
┌───────────────────────────────┐         ┌─────────────────────────┐
│    LendingDividendsView       │         │    DashboardView        │
│ ┌───────────────────────────┐ │         │ ┌─────────────────────┐ │
│ │ SubTabs: Lent | Borrowed  │ │         │ │ 72h Liquidity Guard │ │
│ └───────────────────────────┘ │         │ │ (Includes Debts)    │ │
│ - Net Position Card           │         │ └─────────────────────┘ │
│ - Debt Item Cards & Badges    │         │ - Urgent Due Banners    │
│ - Repayment History Drawer    │         └─────────────────────────┘
│ - Return Money Modal          │                     │
└───────────────────────────────┘                     ▼
                                          ┌─────────────────────────┐
                                          │      CalendarView       │
                                          │ - Debt Due Date Badges  │
                                          │ - Expected Repayments   │
                                          └─────────────────────────┘
```

#### Data Model (`src/types/finance.ts`)

```typescript
export interface DebtRepayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  paymentMode?: 'cash' | 'bank_transfer' | 'upi' | 'other';
  notes?: string;
}

export interface DebtRecord {
  id: string;
  lenderName: string; // Who you borrowed from
  phone?: string;
  principalAmount: number; // Initial borrowed amount
  remainingBalance: number; // Balance left to return
  borrowDate: string; // YYYY-MM-DD
  dueDate: string; // Promised return date YYYY-MM-DD
  interestRatePercent?: number; // Defaults to 0% for personal borrowings
  status: 'active' | 'settled' | 'overdue';
  notes?: string;
  repaymentHistory: DebtRepayment[];
}
```

#### Step-by-Step Implementation Sequence

1. **Types (`src/types/finance.ts`)**: Define `DebtRecord` and `DebtRepayment`.
2. **Storage (`src/utils/storage.ts`)**: Add `KEYS.DEBTS`, initial seed compatibility, export to JSON, and universal JSON importer recovery.
3. **App State (`src/App.tsx`)**: Add `debts` state, CRUD handlers (`onAddDebt`, `onUpdateDebt`, `onDeleteDebt`, `onLogDebtRepayment`), and route contextual floating (+) button when on the Borrowed tab.
4. **Lending & Debts View (`src/components/LendingDividendsView.tsx`)**:
   - Add the 3-way toggle (Lent / Borrowed / Dividends).
   - Add Net Position Banner (What You're Owed vs What You Owe).
   - Render Debt Cards with lender, borrow date, promised return date, days left/overdue badge, and repayment timeline.
   - Add Create Debt Modal and Log Repayment Modal.
5. **Dashboard 72-Hour Guard (`src/components/DashboardView.tsx`)**: Scan active debts with `dueDate` in the next 3 days, adding them to the urgent checklist and liquidity deficit checks.
6. **Financial Calendar (`src/components/CalendarView.tsx`)**: Display debt return obligations on their scheduled return date.
7. **Verification**: Run `npm run lint` and `compile_applet` to ensure zero compilation or type errors.
