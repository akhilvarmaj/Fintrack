import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateLoanMetrics,
  calculateDebtMetrics,
  calculateBusinessMetrics,
} from '../src/utils/financeEngine';
import { getISTDateParts, normalizeToISTDateOnly } from '../src/utils/dates';
import { LoanRecord, DebtRecord, BusinessInvestment, DividendRecord } from '../src/types/finance';

function makeLoan(partial: Partial<LoanRecord> = {}): LoanRecord {
  return {
    id: 'loan-1',
    borrowerName: 'Vikram',
    principalAmount: 100000,
    remainingPrincipal: 100000,
    interestRatePercent: 2,
    monthlyInterestDueDay: 5,
    recurring: true,
    startDate: '2026-10-01',
    firstInterestDueDate: '2026-11-05',
    status: 'active',
    repaymentHistory: [],
    ...partial,
  };
}

test('lending: interest-only, principal-only, combined, partial interest, and multiple repayments', () => {
  const loan = makeLoan({
    remainingPrincipal: 80000,
    interestRatePercent: 2, // 2% of 80,000 = 1,600
    repaymentHistory: [
      {
        id: 'r1',
        date: '2026-11-05',
        amount: 20000,
        type: 'principal',
        principalComponent: 20000,
        periodKey: '2026-11',
      },
      {
        id: 'r2',
        date: '2026-12-03',
        amount: 1000,
        type: 'interest',
        interestComponent: 1000,
        periodKey: '2026-12',
      },
      {
        id: 'r3',
        date: '2026-12-06',
        amount: 5600,
        type: 'combined',
        interestComponent: 600,
        principalComponent: 5000,
        periodKey: '2026-12',
      },
    ],
  });

  // Evaluate as of 2026-12-08
  const summary = calculateLoanMetrics([loan], '2026-12-08');
  const detail = summary.loanDetails[0];
  assert.equal(detail.monthlyInterestExpected, 1600);
  assert.equal(detail.interestPaidCurrentCycle, 1600);
  assert.equal(detail.interestOutstandingCurrentCycle, 0);
  assert.equal(detail.dueStatus, 'paid');
  assert.equal(detail.totalInterestReceivedAllTime, 1600);
  assert.equal(detail.totalPrincipalRepaidAllTime, 25000);
});

test('lending: partial interest paid before due date vs overdue after due date', () => {
  const loan = makeLoan({
    remainingPrincipal: 100000,
    interestRatePercent: 2, // 2,000 expected
    monthlyInterestDueDay: 10,
    repaymentHistory: [
      {
        id: 'r1',
        date: '2026-12-04',
        amount: 800,
        type: 'interest',
        interestComponent: 800,
        periodKey: '2026-12',
      },
    ],
  });

  // Before due date -> partially_paid
  const beforeDue = calculateLoanMetrics([loan], '2026-12-06').loanDetails[0];
  assert.equal(beforeDue.dueStatus, 'partially_paid');
  assert.equal(beforeDue.interestOutstandingCurrentCycle, 1200);

  // Past due date -> overdue with 1,200 outstanding
  const pastDue = calculateLoanMetrics([loan], '2026-12-14');
  assert.equal(pastDue.loanDetails[0].dueStatus, 'overdue');
  assert.equal(pastDue.overdueInterestAmount, 1200);
  assert.equal(pastDue.overdueLoanCount, 1);
});

test('lending: mid-month loan creation without firstInterestDueDate is not falsely marked overdue', () => {
  // Created Dec 12 with dueDay 5 -> first cycle shouldn't be due on Dec 5!
  const midMonthLegacy = makeLoan({
    id: 'loan-mid',
    startDate: '2026-12-12',
    firstInterestDueDate: undefined,
    monthlyInterestDueDay: 5,
  });
  const res = calculateLoanMetrics([midMonthLegacy], '2026-12-15').loanDetails[0];
  assert.equal(res.dueStatus, 'not_yet_due');
  assert.equal(res.needsFirstDueDateConfirmation, true);

  // Explicit firstInterestDueDate in Jan 2027
  const explicitFuture = makeLoan({
    id: 'loan-future',
    startDate: '2026-12-12',
    firstInterestDueDate: '2027-01-05',
    monthlyInterestDueDay: 5,
  });
  const res2 = calculateLoanMetrics([explicitFuture], '2026-12-15').loanDetails[0];
  assert.equal(res2.dueStatus, 'not_yet_due');
  assert.equal(res2.currentCycleDueDate, '2027-01-05');
  assert.equal(res2.needsFirstDueDateConfirmation, false);
});

test('lending: month-end due day clamping, interest overrides, and cleared/non-negative principal', () => {
  const eomLoan = makeLoan({
    startDate: '2024-01-01',
    firstInterestDueDate: '2024-02-29',
    monthlyInterestDueDay: 31,
    interestOverridesByMonth: { '2024-02': 1750 },
  });

  const feb2024 = calculateLoanMetrics([eomLoan], '2024-02-29').loanDetails[0];
  assert.equal(feb2024.currentCycleDueDate, '2024-02-29');
  assert.equal(feb2024.monthlyInterestExpected, 1750);
  assert.equal(feb2024.dueStatus, 'due_today');

  const clearedLoan = makeLoan({ remainingPrincipal: -50, status: 'cleared' });
  const clearedRes = calculateLoanMetrics([clearedLoan], '2026-12-12');
  assert.equal(clearedRes.totalOutstandingPrincipal, 0);
  assert.equal(clearedRes.loanDetails[0].dueStatus, 'cleared');
});

test('timezone: Asia/Kolkata IST conversion avoids UTC midnight date drift', () => {
  // 2026-12-12T18:45:00Z is 2026-12-13 00:15 IST!
  const lateUtc = new Date('2026-12-12T18:45:00.000Z');
  const ist = getISTDateParts(lateUtc);
  assert.equal(ist.dateStr, '2026-12-13');
  assert.equal(ist.monthKey, '2026-12');
  assert.equal(normalizeToISTDateOnly('2026-12-12T18:45:00.000Z'), '2026-12-13');
});

test('debts & business: separate capital, principal, interest, and expected vs received dividends', () => {
  const debts: DebtRecord[] = [
    {
      id: 'd1',
      lenderName: 'Bank Line',
      borrowedAmount: 50000,
      remainingPrincipal: 35000,
      interestRatePercent: 1,
      borrowedDate: '2026-10-01',
      status: 'active',
      repaymentHistory: [
        {
          id: 'dr1',
          date: '2026-11-05',
          amount: 15500,
          type: 'combined',
          principalComponent: 15000,
          interestComponent: 500,
        },
      ],
    },
  ];
  const debtSummary = calculateDebtMetrics(debts);
  assert.equal(debtSummary.totalBorrowed, 50000);
  assert.equal(debtSummary.totalOutstandingLiability, 35000);
  assert.equal(debtSummary.totalPrincipalRepaid, 15000);
  assert.equal(debtSummary.totalInterestPaid, 500);

  const businesses: BusinessInvestment[] = [
    {
      id: 'b1',
      businessName: 'Cafe Partner',
      capitalInvested: 200000,
      capitalReturned: 0,
      startDate: '2026-01-01',
      status: 'active',
    },
  ];
  const dividends: DividendRecord[] = [
    {
      id: 'div1',
      businessId: 'b1',
      businessName: 'Cafe Partner',
      investedCapital: 200000,
      payoutDate: '2026-11-15',
      dividendAmount: 12000,
      payoutStatus: 'received',
      recordKind: 'dividend',
    },
    {
      id: 'div2',
      businessId: 'b1',
      businessName: 'Cafe Partner',
      investedCapital: 200000,
      payoutDate: '2026-12-25',
      dividendAmount: 10000,
      payoutStatus: 'expected',
      recordKind: 'dividend',
    },
    {
      id: 'div3',
      businessId: 'b1',
      businessName: 'Cafe Partner',
      investedCapital: 200000,
      payoutDate: '2026-12-01',
      dividendAmount: 50000,
      payoutStatus: 'received',
      recordKind: 'capital_return',
    },
  ];

  const bizSummary = calculateBusinessMetrics(businesses, dividends);
  assert.equal(bizSummary.totalCapitalInvested, 200000);
  assert.equal(bizSummary.totalCapitalReturned, 50000);
  assert.equal(bizSummary.netCapitalInvested, 150000);
  assert.equal(bizSummary.totalDividendsReceived, 12000);
  assert.equal(bizSummary.totalExpectedDividends, 10000);
  assert.equal(bizSummary.overallYieldPercent, 6);
});
