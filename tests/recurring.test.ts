import test from 'node:test';
import assert from 'node:assert/strict';
import { getRecurringOccurrenceStatus } from '../src/utils/financeEngine';
import { clampDayToMonth, formatDateOnly, isLeapYear } from '../src/utils/dates';
import { RecurringItem, Transaction } from '../src/types/finance';

function makeBill(partial: Partial<RecurringItem> = {}): RecurringItem {
  return {
    id: 'bill-1',
    title: 'House Rent',
    type: 'expense',
    category: 'rent',
    amount: 18000,
    frequency: 'monthly',
    dueDay: 15,
    autoReminderDays: 4,
    status: 'active',
    ...partial,
  };
}

test('recurring: month-end day clamping handles Feb, leap-year Feb 29, 30-day, and 31-day months without date overflow', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2026), false);

  // Due day 31 clamped across months
  assert.equal(formatDateOnly(2026, 2, clampDayToMonth(2026, 2, 31)), '2026-02-28');
  assert.equal(formatDateOnly(2024, 2, clampDayToMonth(2024, 2, 31)), '2024-02-29');
  assert.equal(formatDateOnly(2026, 4, clampDayToMonth(2026, 4, 31)), '2026-04-30');
  assert.equal(formatDateOnly(2026, 12, clampDayToMonth(2026, 12, 31)), '2026-12-31');

  const endOfMonthBill = makeBill({ dueDay: 31 });
  const febOcc = getRecurringOccurrenceStatus(endOfMonthBill, [], '2026-02-28');
  assert.equal(febOcc.dueDateStr, '2026-02-28');
  assert.equal(febOcc.status, 'due_today');

  const leapFebOcc = getRecurringOccurrenceStatus(endOfMonthBill, [], '2024-02-29');
  assert.equal(leapFebOcc.dueDateStr, '2024-02-29');
  assert.equal(leapFebOcc.status, 'due_today');
});

test('recurring: paid, partially paid, overdue, due today, due soon, upcoming, skipped, and variance', () => {
  const bill = makeBill({ dueDay: 15, amount: 10000, autoReminderDays: 4 });

  // Upcoming (6 days before due)
  assert.equal(getRecurringOccurrenceStatus(bill, [], '2026-12-09').status, 'upcoming');

  // Due soon (3 days before due)
  const soon = getRecurringOccurrenceStatus(bill, [], '2026-12-12');
  assert.equal(soon.status, 'due_soon');
  assert.equal(soon.daysDiff, 3);

  // Due today
  assert.equal(getRecurringOccurrenceStatus(bill, [], '2026-12-15').status, 'due_today');

  // Overdue (2 days past due)
  const overdue = getRecurringOccurrenceStatus(bill, [], '2026-12-17');
  assert.equal(overdue.status, 'overdue');
  assert.equal(overdue.daysDiff, 2);

  // Skipped
  const skippedBill = makeBill({ skippedPeriods: ['2026-12'] });
  assert.equal(getRecurringOccurrenceStatus(skippedBill, [], '2026-12-17').status, 'skipped');

  // Partial payment before due date -> partially_paid
  const partialTx: Transaction = {
    id: 'p1',
    type: 'expense',
    category: 'rent',
    title: 'Rent Part 1',
    amount: 4000,
    date: '2026-12-10',
    recurringId: 'bill-1',
    recurringPeriodKey: '2026-12',
    createdAt: '2026-12-10T10:00:00Z',
  };
  const partialOcc = getRecurringOccurrenceStatus(bill, [partialTx], '2026-12-12');
  assert.equal(partialOcc.status, 'partially_paid');
  assert.equal(partialOcc.paidAmount, 4000);
  assert.equal(partialOcc.remainingAmount, 6000);

  // Second payment settles with higher actual amount (+500 variance)
  const settleTx: Transaction = {
    id: 'p2',
    type: 'expense',
    category: 'rent',
    title: 'Rent Part 2',
    amount: 6500,
    date: '2026-12-14',
    recurringId: 'bill-1',
    recurringPeriodKey: '2026-12',
    createdAt: '2026-12-14T10:00:00Z',
  };
  const paidOcc = getRecurringOccurrenceStatus(bill, [partialTx, settleTx], '2026-12-16');
  assert.equal(paidOcc.status, 'paid');
  assert.equal(paidOcc.paidAmount, 10500);
  assert.equal(paidOcc.remainingAmount, 0);
  assert.equal(paidOcc.variance, 500);
  assert.equal(paidOcc.paymentCount, 2);
});

test('recurring: weekly, quarterly, yearly, and custom interval schedules work accurately', () => {
  const weekly = makeBill({ id: 'w1', frequency: 'weekly', dueDay: 5, amount: 1500 });
  // 2026-12-11 is Friday (dow=5)
  const wOcc = getRecurringOccurrenceStatus(weekly, [], '2026-12-11');
  assert.equal(wOcc.dueDateStr, '2026-12-11');
  assert.equal(wOcc.status, 'due_today');

  const quarterly = makeBill({
    id: 'q1',
    frequency: 'quarterly',
    dueDay: 10,
    anchorDate: '2026-01-10',
  });
  const qOcc = getRecurringOccurrenceStatus(quarterly, [], '2026-10-10');
  assert.equal(qOcc.periodKey, '2026-Q4');
  assert.equal(qOcc.dueDateStr, '2026-10-10');
  assert.equal(qOcc.status, 'due_today');

  const yearly = makeBill({
    id: 'y1',
    frequency: 'yearly',
    dueDay: 20,
    anchorDate: '2026-08-20',
  });
  const yOcc = getRecurringOccurrenceStatus(yearly, [], '2026-08-20');
  assert.equal(yOcc.periodKey, '2026');
  assert.equal(yOcc.dueDateStr, '2026-08-20');

  const custom = makeBill({
    id: 'c1',
    frequency: 'custom',
    customIntervalDays: 14,
    anchorDate: '2026-12-01',
  });
  const cOcc = getRecurringOccurrenceStatus(custom, [], '2026-12-15');
  assert.equal(cOcc.dueDateStr, '2026-12-15');
  assert.equal(cOcc.status, 'due_today');
});
