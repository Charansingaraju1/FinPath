import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

function formatCurrency(amount, currency = 'INR') {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }
  const isWhole = amount % 1 === 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatCompactCurrency(amount, currency = 'INR') {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) {
    const cr = abs / 10000000;
    return `${sign}₹${cr % 1 === 0 ? cr : cr.toFixed(1)}Cr`;
  }
  if (abs >= 100000) {
    const l = abs / 100000;
    return `${sign}₹${l % 1 === 0 ? l : l.toFixed(1)}L`;
  }
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}₹${k % 1 === 0 ? k : k.toFixed(1)}k`;
  }
  return formatCurrency(amount, currency);
}

function calculateGoalMonthlyRequired(targetAmount, currentAllocated, monthsRemaining) {
  const gap = Math.max(0, (targetAmount || 0) - (currentAllocated || 0));
  const months = Math.max(1, monthsRemaining || 1);
  return Math.round(gap / months);
}

function calculateMonthsToReach(goalTarget, currentSavings, monthlyContribution, annualRate) {
  const monthlyRate = annualRate / 12;
  const p = Math.max(0, currentSavings);
  const pmt = Math.max(0, monthlyContribution);
  if (p >= goalTarget) return 0;
  if (pmt <= 0) return 0;
  if (monthlyRate === 0) return Math.ceil((goalTarget - p) / pmt);
  const numerator = Math.log((goalTarget * monthlyRate + pmt) / (p * monthlyRate + pmt));
  const denominator = Math.log(1 + monthlyRate);
  return denominator > 0 && numerator > 0 ? Math.ceil(numerator / denominator) : 0;
}

describe('FinPath Frontend Currency & Calculation Utilities', () => {
  test('formatCurrency formats INR amounts with Indian grouping and decimals', () => {
    assert.equal(formatCurrency(1000), '₹1,000');
    assert.equal(formatCurrency(100000), '₹1,00,000');
    assert.equal(formatCurrency(1234.5), '₹1,234.50');
    assert.equal(formatCurrency(-25000), '-₹25,000');
    assert.equal(formatCurrency(NaN), '—');
    assert.equal(formatCurrency(null), '—');
  });

  test('formatCompactCurrency handles null, undefined, and NaN gracefully', () => {
    assert.equal(formatCompactCurrency(null), '—');
    assert.equal(formatCompactCurrency(undefined), '—');
    assert.equal(formatCompactCurrency(NaN), '—');
  });

  test('formatCompactCurrency formats Crores correctly', () => {
    assert.equal(formatCompactCurrency(10000000), '₹1Cr');
    assert.equal(formatCompactCurrency(25000000), '₹2.5Cr');
    assert.equal(formatCompactCurrency(-15000000), '-₹1.5Cr');
  });

  test('formatCompactCurrency formats Lakhs correctly', () => {
    assert.equal(formatCompactCurrency(100000), '₹1L');
    assert.equal(formatCompactCurrency(350000), '₹3.5L');
    assert.equal(formatCompactCurrency(-200000), '-₹2L');
  });

  test('formatCompactCurrency formats Thousands correctly', () => {
    assert.equal(formatCompactCurrency(1000), '₹1k');
    assert.equal(formatCompactCurrency(50000), '₹50k');
    assert.equal(formatCompactCurrency(75500), '₹75.5k');
  });

  test('calculateGoalMonthlyRequired computes linear contribution accurately', () => {
    assert.equal(calculateGoalMonthlyRequired(100000, 20000, 8), 10000);
    assert.equal(calculateGoalMonthlyRequired(50000, 60000, 6), 0);
    assert.equal(calculateGoalMonthlyRequired(10000, 0, 0), 10000);
  });

  test('calculateMonthsToReach returns 0 when currentSavings already meets or exceeds goal', () => {
    assert.equal(calculateMonthsToReach(100000, 100000, 5000, 0.08), 0);
    assert.equal(calculateMonthsToReach(100000, 150000, 5000, 0.08), 0);
    assert.ok(calculateMonthsToReach(100000, 0, 10000, 0) === 10);
  });
});
