import { afterEach, describe, expect, it, vi } from 'vitest';
import { CashflowFilter } from './types';
import { generateCashflowReport, getTransactions } from './cashflowService';

const currentMonthFilters: CashflowFilter = {
  period: 'monthly',
  year: new Date().getFullYear(),
  month: new Date().getMonth(),
  startDate: null,
  endDate: null,
};

describe('cashflowService demo data', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('generates a report whose totals match the confirmed transactions', async () => {
    vi.useFakeTimers();
    const reportPromise = generateCashflowReport(currentMonthFilters);
    await vi.advanceTimersByTimeAsync(500);
    const report = await reportPromise;
    const finalDay = report.dailyCashflow[report.dailyCashflow.length - 1];

    expect(report.summary.totalIncome).toBe(44000);
    expect(report.summary.totalExpense).toBe(45500);
    expect(report.summary.netCashflow).toBe(-1500);
    expect(report.summary.closingBalance).toBe(33500);
    expect(report.dailyCashflow.reduce((total, day) => total + day.income, 0)).toBe(44000);
    expect(report.dailyCashflow.reduce((total, day) => total + day.expense, 0)).toBe(45500);
    expect(finalDay.balance).toBe(33500);
  });

  it('applies category, type, and status filters to transactions', async () => {
    vi.useFakeTimers();
    const transactionsPromise = getTransactions({
      ...currentMonthFilters,
      categories: ['sales'],
      types: ['income'],
      status: ['confirmed'],
    });
    await vi.advanceTimersByTimeAsync(500);
    const transactions = await transactionsPromise;

    expect(transactions).toHaveLength(2);
    expect(transactions.every(transaction =>
      transaction.category === 'sales' &&
      transaction.type === 'income' &&
      transaction.status === 'confirmed'
    )).toBe(true);
  });
});
