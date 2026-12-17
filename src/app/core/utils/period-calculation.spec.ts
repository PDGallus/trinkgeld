import {
  buildPeriod,
  buildSharesForPeriod,
  calculateAdjustedFactor,
  calculateTrend,
  calculateWeeksAbsentFromLateEntry,
  nextMondayAfter,
  recalculateShares,
} from './period-calculation';

describe('period-calculation', () => {
  it('builds shares and rounds payouts down to 5-euro steps', () => {
    const period = buildPeriod(
      {
        id: 'period-1',
        totalTip: 1200,
        carryOverIncluded: 1000,
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        payoutDate: null,
      },
      undefined,
    );

    const shares = buildSharesForPeriod(
      period.id,
      [
        {
          id: 'a',
          name: 'A',
          weeklyHours: 40,
          baseFactor: 1,
          active: true,
          createdAt: '2026-03-25T00:00:00.000Z',
          updatedAt: '2026-03-25T00:00:00.000Z',
        },
        {
          id: 'b',
          name: 'B',
          weeklyHours: 20,
          baseFactor: 0.5,
          active: true,
          createdAt: '2026-03-25T00:00:00.000Z',
          updatedAt: '2026-03-25T00:00:00.000Z',
        },
      ],
      period.carryOverIncluded,
    );

    const result = recalculateShares(period, shares);
    expect(result.totalAdjustedFactor).toBe(1.5);
    expect(result.shares[0].amount).toBe(665);
    expect(result.shares[1].amount).toBe(330);
    expect(result.controlSum).toBe(995);
    expect(result.remainder).toBe(5);
  });

  it('reduces adjusted factor from sick units based on period weeks', () => {
    expect(calculateAdjustedFactor(1, 4, 1)).toBe(0.75);
    expect(calculateAdjustedFactor(1, 4, 4)).toBe(0);
    expect(calculateAdjustedFactor(1, 4, 6)).toBe(0);
  });

  it('returns trend icon from previous period comparison', () => {
    const trend = calculateTrend(150, 100);
    expect(trend.percent).toBe(50);
    expect(trend.icon).toBe('up');
  });

  describe('calculateWeeksAbsentFromLateEntry', () => {
    it('returns 0 when there is no entry date', () => {
      expect(calculateWeeksAbsentFromLateEntry(undefined, '2026-03-01', '2026-03-28', 4)).toBe(0);
    });

    it('returns 0 when entry date is on or before the period start', () => {
      expect(calculateWeeksAbsentFromLateEntry('2026-03-01T00:00:00.000Z', '2026-03-01', '2026-03-28', 4)).toBe(0);
    });

    it('returns the number of whole weeks missed before a late entry', () => {
      expect(calculateWeeksAbsentFromLateEntry('2026-03-15T00:00:00.000Z', '2026-03-01', '2026-03-28', 4)).toBe(2);
    });

    it('caps at the total period weeks when entry is after the period ends', () => {
      expect(calculateWeeksAbsentFromLateEntry('2026-04-01T00:00:00.000Z', '2026-03-01', '2026-03-28', 4)).toBe(4);
    });
  });

  describe('nextMondayAfter', () => {
    it('returns the next Monday for a Saturday', () => {
      // 2026-03-28 is a Saturday → next Monday is 2026-03-30
      expect(nextMondayAfter('2026-03-28')).toBe('2026-03-30');
    });

    it('returns the next Monday for a Sunday (day after)', () => {
      // 2026-07-05 is a Sunday → next Monday is 2026-07-06
      expect(nextMondayAfter('2026-07-05')).toBe('2026-07-06');
    });

    it('returns the next Monday for a Monday (7 days later)', () => {
      // 2026-07-06 is a Monday → next Monday is 2026-07-13
      expect(nextMondayAfter('2026-07-06')).toBe('2026-07-13');
    });

    it('returns the next Monday for a Wednesday', () => {
      // 2026-07-08 is a Wednesday → next Monday is 2026-07-13
      expect(nextMondayAfter('2026-07-08')).toBe('2026-07-13');
    });
  });
});

describe('buildSharesForPeriod with period window', () => {
  const employee = (id: string, entryDate?: string) => ({
    id,
    name: id,
    weeklyHours: 40,
    baseFactor: 1,
    active: true,
    entryDate,
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
  });

  it('prorates an employee who enters mid-period', () => {
    const shares = buildSharesForPeriod('p', [employee('a'), employee('b', '2026-03-15')], 1000, {
      startDate: '2026-03-01',
      weeks: 4,
      effectiveEndDate: '2026-03-28',
    });

    expect(shares.map((s) => s.adjustedFactor)).toEqual([1, 0.5]);
    expect(shares[0].amount).toBeGreaterThan(shares[1].amount);
  });
});
