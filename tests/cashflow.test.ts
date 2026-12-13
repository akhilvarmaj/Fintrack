import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTransaction,
  calculateCashBalances,
  calculateHistoricalBalances,
} from '../src/utils/financeEngine';
import { Transaction } from '../src/types/finance';

function makeTx(partial: Partial<Transaction> & { id: string }): Transaction {
  return {
    type: 'expense',
    category: 'other',
    title: 'Test Tx',
    amount: 0,
    date: '2026-12-10',
    createdAt: '2026-12-10T10:00:00.000Z',
    ...partial,
  };
}

test('cashflow: positive, negative, and zero balances are never clamped to zero', () => {
  // Zero balance
  const zeroRes = calculateCashBalances([], 0);
  assert.equal(zeroRes.availableCash, 0);

  // Positive balance with opening balance
  const posRes = calculateCashBalances(
    [
      makeTx({ id: 't1', type: 'income', category: 'salary', amount: 50000 }),
      makeTx({ id: 't2', type: 'expense', category: 'rent', amount: 18000 }),
    ],
    10000
  );
  assert.equal(posRes.availableCash, 42000);
  assert.equal(posRes.earnedIncome, 50000);
  assert.equal(posRes.operatingExpenses, 18000);
  assert.equal(posRes.netOperatingCashFlow, 32000);

  // Negative balance must remain visible and negative
  const negRes = calculateCashBalances(
    [
      makeTx({ id: 't1', type: 'income', category: 'salary', amount: 10000 }),
      makeTx({ id: 't2', type: 'expense', category: 'rent', amount: 25000 }),
    ],
    2000
  );
  assert.equal(negRes.availableCash, -13000);
  assert.equal(negRes.netOperatingCashFlow, -15000);
});

test('cashflow: lending disbursement, principal repayment, interest, borrowing, debt, business & transfer classification', () => {
  const txs: Transaction[] = [
    // Earned income +50,000
    makeTx({ id: '1', type: 'income', category: 'salary', amount: 50000, date: '2026-12-01' }),
    // Loan given -20,000 (cash outflow, NOT operating expense)
    makeTx({ id: '2', type: 'expense', category: 'loan_disbursement', amount: 20000, date: '2026-12-02' }),
    // Loan principal returned +5,000 (cash inflow, NOT earned income)
    makeTx({ id: '3', type: 'income', category: 'loan_principal', amount: 5000, date: '2026-12-05' }),
    // Loan interest received +1,000 (cash inflow AND earned income)
    makeTx({ id: '4', type: 'income', category: 'loan_interest', amount: 1000, date: '2026-12-05' }),
    // Borrowed money +15,000 (cash inflow, NOT earned income)
    makeTx({ id: '5', type: 'income', category: 'borrowing_received', amount: 15000, date: '2026-12-06' }),
    // Debt principal repaid -4,000 (cash outflow, NOT operating expense)
    makeTx({ id: '6', type: 'expense', category: 'debt_principal', amount: 4000, date: '2026-12-07' }),
    // Debt interest paid -500 (cash outflow AND operating expense)
    makeTx({ id: '7', type: 'expense', category: 'debt_interest', amount: 500, date: '2026-12-07' }),
    // Business capital invested -10,000 (cash outflow, NOT operating expense)
    makeTx({ id: '8', type: 'expense', category: 'investment', amount: 10000, date: '2026-12-08' }),
    // Business capital returned +3,000 (cash inflow, NOT earned income)
    makeTx({ id: '9', type: 'income', category: 'business_capital_return', amount: 3000, date: '2026-12-09' }),
    // Dividend received +2,000 (cash inflow AND earned income)
    makeTx({ id: '10', type: 'income', category: 'dividend', amount: 2000, date: '2026-12-10' }),
    // Internal transfer 8,000 (zero effect on cash, income, or expense)
    makeTx({ id: '11', type: 'transfer', category: 'internal_transfer', amount: 8000, date: '2026-12-10' }),
    // Ordinary expense -7,500
    makeTx({ id: '12', type: 'expense', category: 'groceries', amount: 7500, date: '2026-12-11' }),
  ];

  const summary = calculateCashBalances(txs, 10000);

  // Cash inflows: 50000 + 5000 + 1000 + 15000 + 3000 + 2000 = 76000
  assert.equal(summary.cashInflows, 76000);
  // Cash outflows: 20000 + 4000 + 500 + 10000 + 7500 = 42000
  assert.equal(summary.cashOutflows, 42000);
  // Available cash: 10000 + 76000 - 42000 = 44000
  assert.equal(summary.availableCash, 44000);

  // Earned income: salary 50000 + loan_interest 1000 + dividend 2000 = 53000
  assert.equal(summary.earnedIncome, 53000);
  // Operating expenses: debt_interest 500 + groceries 7500 = 8000
  assert.equal(summary.operatingExpenses, 8000);
  assert.equal(summary.netOperatingCashFlow, 45000);
});

test('cashflow: historical monthly & daily balances reconcile across month boundaries and multiple txs per day', () => {
  const txs: Transaction[] = [
    // November activity
    makeTx({ id: 'n1', type: 'income', category: 'salary', amount: 40000, date: '2026-11-30' }),
    makeTx({ id: 'n2', type: 'expense', category: 'rent', amount: 15000, date: '2026-11-30' }),
    // December multiple txs on Dec 05
    makeTx({ id: 'd1', type: 'expense', category: 'groceries', amount: 2500, date: '2026-12-05' }),
    makeTx({ id: 'd2', type: 'expense', category: 'dining', amount: 1500, date: '2026-12-05' }),
    makeTx({ id: 'd3', type: 'income', category: 'freelance', amount: 10000, date: '2026-12-05' }),
    // January future tx must NOT pollute December closing balance
    makeTx({ id: 'j1', type: 'income', category: 'salary', amount: 90000, date: '2027-01-01' }),
  ];

  const decReport = calculateHistoricalBalances(txs, 5000, 2026, 12);
  // Opening Dec balance = 5000 + 40000 - 15000 = 30000
  assert.equal(decReport.openingBalance, 30000);
  assert.equal(decReport.monthIncome, 10000);
  assert.equal(decReport.monthExpenses, 4000);
  // Closing Dec balance = 30000 + 10000 - 4000 = 36000
  assert.equal(decReport.closingBalance, 36000);
  assert.equal(decReport.dailyBalances.length, 31);

  const dec5 = decReport.dailyBalances.find((d) => d.date === '2026-12-05');
  assert.ok(dec5);
  assert.equal(dec5.inflows, 10000);
  assert.equal(dec5.outflows, 4000);
  assert.equal(dec5.closingBalance, 36000);

  // Edit / delete recalculation verification
  const afterDelete = calculateCashBalances(txs.filter((t) => t.id !== 'd3'), 5000);
  // Opening 5000 + 40000 - 15000 - 4000 + 90000 = 116000
  assert.equal(afterDelete.availableCash, 116000);
});

test('cashflow: invalid amounts and dates are flagged rather than silently zeroed', () => {
  const invalidAmount = classifyTransaction(
    makeTx({ id: 'bad1', type: 'expense', amount: Number.NaN })
  );
  assert.equal(invalidAmount.isValid, false);

  const negativeAmount = classifyTransaction(
    makeTx({ id: 'bad2', type: 'expense', amount: -500 })
  );
  assert.equal(negativeAmount.isValid, false);

  const res = calculateCashBalances(
    [
      makeTx({ id: 'ok', type: 'income', category: 'salary', amount: 1000, date: '2026-12-01' }),
      makeTx({ id: 'badDate', type: 'expense', amount: 500, date: 'invalid-date' }),
      makeTx({ id: 'badAmt', type: 'expense', amount: Number.NaN, date: '2026-12-02' }),
    ],
    0
  );
  assert.equal(res.availableCash, 1000);
  assert.equal(res.invalidTransactions.length, 2);
});
