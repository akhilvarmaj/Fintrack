# FinFlow — Real-Time Financial OS (v3 Logic & Vault Upgrade)

Comprehensive architectural blueprint to implement flexible monthly peer lending interest, automated last-working-day salary recurrence, an Emergency Document Vault (supporting PDFs, images, Excel, Docs with real-time search and backup), Master Password recovery without hardcoded bypasses, live deficit banners and reflection popups, task comment threads, and settings layout shift fixes.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The following real-time business logic decisions have been confirmed and will guide the implementation:

- **Security & Lock Screen**: Remove the casual "Reset PIN to 1234" button. Lock screen will strictly verify the 4-digit PIN. An emergency recovery modal will permit unlocking ONLY via a custom **Master Password** configured by the user in Settings (defaulting to a secure fallback master password configured in settings).
- **Salary Recurring Engine**: Calculates the exact **last working day of each month** based on Monday–Saturday working days (if the month ends on Sunday, salary credits on Saturday). Recurring salary auto-calculates the next credit date while allowing the user to adjust the amount (bonuses, increments) at any time.
- **Flexible Peer Lending Ledger**: Loan interest is no longer locked to a fixed percentage. It recurs monthly until manually stopped, and users can modify each month's expected interest rate/amount, log variable interest received, and review cumulative yield.
- **Emergency Document Vault**: Upload and store any emergency file (PDFs, images, Word docs, Excel spreadsheets) encoded locally in storage. Documents support titles, categories, tags (e.g., `#DrivingLicense`, `#Insurance`, `#Vehicle`), expiration dates, real-time search, instant preview/download, and 100% inclusion in the JSON backup.
- **Expense Deficit Management**: When monthly outflow exceeds inflow (deficit), the dashboard displays a live warning banner and triggers an interactive **Monthly Deficit Audit** modal prompting the user on how the shortfall was financed (e.g. Emergency Fund, Credit Card Rollover, Borrowing) with notes.
- **Settings Screen Stability**: Fix the layout bug where opening Settings causes the entire background page to shift downwards.
- **Enhanced Notepad with Comments**: Tasks support status progression (To Do $\rightarrow$ In Progress $\rightarrow$ Settled) plus a chronological comment thread on every note for tracking communication logs (e.g., "Called borrower on 5th, promised to pay by 8th").

---

## 1. Overview & Core Concept

FinFlow v3 transforms from a basic ledger into an authoritative, offline personal financial workstation that reflects real-world complexities: variable monthly loan returns, automated last-working-day corporate salary credits, emergency document safety, and disciplined deficit analysis.

---

## 2. User Experience & Visual Design

```
┌─────────────────────────────────────────────────────────────┐
│             Top Bar: Theme, Vault, Privacy, Lock            │
├─────────────────────────────────────────────────────────────┤
│  Minimal Clean Dashboard:                                   │
│   ├─ Hero Card: Net Monthly Cashflow & Savings Rate         │
│   ├─ Deficit Alert Banner (if Outflow > Inflow)             │
│   ├─ Action Items Carousel (Upcoming Bills & Loan Interest) │
│   └─ Recent Activity Stream (Edit / Delete / Filter)        │
├─────────────────────────────────────────────────────────────┤
│  Dedicated Modules:                                         │
│   ├─ 1. Bills & Recurring Incomes (Salary on Last Work Day) │
│   ├─ 2. Flexible Peer Lending & Dividends Ledger            │
│   ├─ 3. Financial Calendar with Day Details                 │
│   ├─ 4. Task Notepad with Comment & Progress Logs           │
│   ├─ 5. Emergency Document Vault (Search & Previews)        │
│   └─ 6. Fixed Settings Modal (Zero Layout Shift)            │
└─────────────────────────────────────────────────────────────┘
```

### Visual Polish & High-Contrast Design
- **Theme Support**: Seamless dual theme (clean crisp Light Mode default with dark text `#0F172A`, plus Midnight Obsidian Dark Mode `#090D16`).
- **Minimalist Dashboard**: Clean typography (`Outfit` headers + `JetBrains Mono` tabular figures), no clutter, spacious touch cards.
- **Deficit Banner**: Vivid amber/rose alert strip indicating exact net deficit with an interactive **"Reflect on Deficit"** button.

---

## 3. Key Product Decisions & Logic Specifications

### Decision 1: Last Working Day Salary Calculation Logic
- *Rule*: Working days are Monday through Saturday. Sunday is non-working.
- *Algorithm*:
  ```typescript
  export function getLastWorkingDayOfMonth(year: number, month: number): string {
    // month is 0-indexed (0=Jan, 11=Dec)
    const lastDay = new Date(year, month + 1, 0); // last day of month
    if (lastDay.getDay() === 0) {
      // Sunday -> step back 1 day to Saturday
      lastDay.setDate(lastDay.getDate() - 1);
    }
    return formatDate(lastDay);
  }
  ```
- *User Control*: Shows the exact calculated credit date (e.g., "Saturday, Oct 31" or "Friday, Nov 30"), with a button to adjust the expected salary amount.

### Decision 2: Flexible Monthly Peer Lending Interest
- *Rule*: Peer loans recur every month until stopped/cleared.
- *Dynamic Rate*: Instead of assuming interest is identical every month, loans maintain an active default rate that can be overridden for any specific month. When logging interest, user can adjust the amount received.
- *Status*: Can be set to `'active'`, `'paused'`, or `'cleared'`.

### Decision 3: Emergency Document Vault
- *Storage*: Uploaded files are converted to Base64 strings with metadata:
  ```typescript
  interface VaultDocument {
    id: string;
    title: string;
    category: 'identity' | 'vehicle' | 'insurance' | 'property' | 'financial' | 'other';
    tags: string[];
    fileName: string;
    fileType: string; // pdf, image/jpeg, image/png, application/vnd...
    fileSize: number;
    fileData: string; // Base64 data URL
    expiryDate?: string;
    notes?: string;
    createdAt: string;
  }
  ```
- *Capabilities*: Instant text search across title and tags, filter by category, in-app file preview (for images & PDFs) / download, and complete inclusion in the local JSON backup file.

### Decision 4: Task Notepad with Progress & Discussion Logs
- *Threaded Notes*: Each task contains `comments: { id, text, createdAt }[]`.
- *Use Case*: Tracking follow-ups, partial payments, agreement revisions, or reminders with timestamps.

### Decision 5: Fix Settings Layout Shift
- *Root Cause*: Previous settings sheet applied styling that altered document flow or container padding.
- *Fix*: Mount settings in a dedicated `fixed inset-0 z-50` overlay with `overflow-y-auto` independent of the main container, preventing page jumps.

---

## 4. Technical Architecture & Component Mapping

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FinFlow Core State Engine                       │
├────────────────────────────────────────────────────────────────────────┤
│ - Settings: { pin, masterPassword, theme, currency, isPinEnabled }     │
│ - Transactions: Transaction[]                                          │
│ - RecurringItems: (Expenses AND Incomes, with lastWorkingDay helper)   │
│ - Loans: LoanRecord[] (Flexible interest rate & recurring logs)        │
│ - Dividends: DividendRecord[]                                          │
│ - Notes: FinancialNote[] (with status progression & comment threads)   │
│ - VaultDocuments: VaultDocument[] (Files, tags, search index)          │
│ - DeficitAuditLog: DeficitAuditEntry[] (Monthly deficit reflections)   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Execution Steps
1. **Update Data Types (`src/types/finance.ts`)**:
   - Add `masterPassword` to `AppSettings`.
   - Update `RecurringItem` to support `type: 'expense' | 'income'` and `isLastWorkingDay?: boolean`.
   - Update `LoanRecord` to support variable monthly interest overrides and recurrence.
   - Add `VaultDocument` entity and `DeficitAuditEntry` entity.
   - Update `FinancialNote` with `comments: { id: string, text: string, createdAt: string }[]`.
2. **Update Utilities (`src/utils/storage.ts` & `src/utils/formatters.ts`)**:
   - Implement `getLastWorkingDayOfMonth(year, month)`.
   - Update storage manager to persist Vault documents and deficit reflection logs.
   - Update JSON backup exporter to include emergency vault documents and deficit logs.
3. **Refactor Lock Screen (`src/components/PINLockScreen.tsx`)**:
   - Remove "Reset PIN to 1234".
   - Implement secure "Unlock with Master Password" modal verifying `settings.masterPassword`.
4. **Build Emergency Document Vault (`src/components/DocumentVaultView.tsx`)**:
   - File drag-and-drop / file selector supporting all doc, image, PDF, and spreadsheet types.
   - Real-time search bar (by title, tag, or category).
   - In-app preview and download.
5. **Upgrade Recurring Manager & Salary Scheduler (`src/components/RecurringBillsView.tsx`)**:
   - Add recurring income support (Salary on last working day of month).
   - 1-tap "Confirm Income Credited" or "Confirm Bill Paid".
6. **Upgrade Peer Lending & Dividends (`src/components/LendingDividendsView.tsx`)**:
   - Support variable monthly interest adjustments and recurring status.
7. **Refactor Task Notepad (`src/components/NotesTrackerView.tsx`)**:
   - Add progress status stepper + timestamped comment logging thread on each task.
8. **Refactor Dashboard & Deficit Insight (`src/components/DashboardView.tsx`)**:
   - Minimal clean overview card.
   - Live deficit warning banner when outflow > inflow.
   - Interactive Month-End Deficit Reflection modal.
9. **Fix Settings Modal (`src/components/SettingsModal.tsx`)**:
   - Fix background scroll/movement bug.
   - Add Master Password management.
10. **Verify & Test**:
    - Run `lint_applet` and `compile_applet`.
    - Run `npm run build` to ensure clean Vercel compilation.
