import test from 'node:test';
import assert from 'node:assert/strict';
import { getLastWorkingDayOfMonth } from '../src/utils/dates';
import {
  calculateSalaryReport,
  getRecurringOccurrenceStatus,
} from '../src/utils/financeEngine';
import { RecurringItem, Transaction } from '../src/types/finance';

const salarySchedule: RecurringItem = {
  id: 'sal-1',
  title: 'Monthly Salary',
  type: 'income',
  category: 'salary',
  amount: 85000,
  frequency: 'monthly',
  dueDay: 30,
  isLastWorkingDay: true,
  workingDaysRule: 'mon_sat',
  autoReminderDays: 3,
  status: 'active',
};

test('salary: last working day rules (mon_sat vs mon_fri, Sunday rollback, manual override)', () => {
  // May 2026: May 31 is Sunday. mon_sat -> Sat May 30; mon_fri -> Fri May 29.
  const mayMonSat = getLastWorkingDayOfMonth(2026, 4, 'mon_sat');
  assert.equal(mayMonSat.dateStr, '2026-05-30');
  assert.equal(mayMonSat.dayName, 'Saturday');

  const mayMonFri = getLastWorkingDayOfMonth(2026, 4, 'mon_fri');
  assert.equal(mayMonFri.dateStr, '2026-05-29');
  assert.equal(mayMonFri.dayName, 'Friday');

  // Jan 2027: Jan 31 is Sunday.
  const janMonSat = getLastWorkingDayOfMonth(2027, 0, 'mon_sat');
  assert.equal(janMonSat.dateStr, '2027-01-30');

  // Manual override takes strict precedence
  const overridden = getLastWorkingDayOfMonth(2026, 11, 'mon_sat', '2026-12-28');
  assert.equal(overridden.dateStr, '2026-12-28');
  assert.equal(overridden.isManualOverride, true);
});

test('salary: same-month vs following-month receipt separates cash flow date from earned salaryPeriod', () => {
  // December 2026 salary credited late on January 1, 2027
  const txs: Transaction[] = [
    {
      id: 'tx-sal-dec',
      type: 'income',
      category: 'salary',
      title: 'December Salary',
      amount: 85000,
      date: '2027-01-01', // Actual cash receipt in Jan 2027
      salaryPeriod: '2026-12', // Earned period is Dec 2026
      recurringId: 'sal-1',
      recurringPeriodKey: '2026-12',
      createdAt: '2027-01-01T08:00:00.000Z',
    },
  ];

  // Cash-flow mode for Dec 2026 -> 0 received in Dec cash flow
  const decCash = calculateSalaryReport(txs, [salarySchedule], 2026, 12, 'cash_flow');
  assert.equal(decCash.receivedSalary, 0);

  // Cash-flow mode for Jan 2027 -> 85,000 received in Jan cash flow
  const janCash = calculateSalaryReport(txs, [salarySchedule], 2027, 1, 'cash_flow');
  assert.equal(janCash.receivedSalary, 85000);

  // Income-period mode for Dec 2026 -> Dec salary IS settled!
  const decEarned = calculateSalaryReport(txs, [salarySchedule], 2026, 12, 'income_period');
  assert.equal(decEarned.receivedSalary, 85000);
  assert.equal(decEarned.pendingSalary, 0);
  assert.equal(decEarned.schedules[0].status, 'paid');
  assert.deepEqual(decEarned.schedules[0].actualDates, ['2027-01-01']);

  // Income-period mode for Jan 2027 -> Jan salary has NOT been credited yet!
  const janEarned = calculateSalaryReport(txs, [salarySchedule], 2027, 1, 'income_period');
  assert.equal(janEarned.receivedSalary, 0);
  assert.equal(janEarned.pendingSalary, 85000);
});

test('salary: early receipt and duplicate occurrence prevention via recurringPeriodKey', () => {
  const txs: Transaction[] = [
    {
      id: 'tx-sal-early',
      type: 'income',
      category: 'salary',
      title: 'Nov Salary Early',
      amount: 85000,
      date: '2026-11-27',
      salaryPeriod: '2026-11',
      recurringId: 'sal-1',
      recurringPeriodKey: '2026-11',
      createdAt: '2026-11-27T10:00:00.000Z',
    },
  ];

  const occNov = getRecurringOccurrenceStatus(salarySchedule, txs, '2026-11-30');
  assert.equal(occNov.status, 'paid');
  assert.equal(occNov.remainingAmount, 0);
});
