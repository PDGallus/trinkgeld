import {TestBed} from '@angular/core/testing';
import {format} from 'date-fns';
import {Employee} from '../models';
import {PeriodsLocalStorageRepository} from '../repositories/periods-local-storage.repository';
import {SharesLocalStorageRepository} from '../repositories/shares-local-storage.repository';
import {TipDepositsLocalStorageRepository} from '../repositories/tip-deposits-local-storage.repository';
import {PeriodsStore} from './periods.store';
import {calculateWeeksFromDateRange} from '../utils/period-calculation';

describe('PeriodsStore deposits', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('adds deposit to open period and recalculates totals', () => {
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const depositsRepository = TestBed.inject(TipDepositsLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 100,
        carryOverIncluded: 100,
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        weeks: 4,
        payoutDate: null,
        tipPerWeek: 25,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 2,
        controlSum: 100,
        remainder: 0,
        createdAt: '2026-03-25T00:00:00.000Z',
        updatedAt: '2026-03-25T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      {
        id: 's1',
        periodId: 'p-open',
        employeeId: 'a',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 50,
      },
      {
        id: 's2',
        periodId: 'p-open',
        employeeId: 'b',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 50,
      },
    ]);

    store.loadFromLocalStorage();
    store.addDepositToPeriod('p-open', 20, '2026-03-26');

    const updated = periodsRepository.getById('p-open');
    expect(updated?.carryOverIncluded).toBe(120);
    expect(updated?.totalTip).toBe(120);
    expect(updated?.tipPerWeek).toBe(30);

    const shares = sharesRepository.getByPeriodId('p-open');
    expect(shares).toHaveLength(2);
    expect(shares[0].amount + shares[1].amount).toBe(120);

    const deposits = depositsRepository.getByPeriodId('p-open');
    expect(deposits).toHaveLength(1);
    expect(deposits[0].amount).toBe(20);
    expect(deposits[0].date).toBe('2026-03-26');
  });

  it('deletes deposit from open period, recalculates totals and writes a log entry', () => {
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const depositsRepository = TestBed.inject(TipDepositsLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 120,
        carryOverIncluded: 120,
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        weeks: 4,
        payoutDate: null,
        tipPerWeek: 30,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 2,
        controlSum: 120,
        remainder: 0,
        createdAt: '2026-03-25T00:00:00.000Z',
        updatedAt: '2026-03-25T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      {
        id: 's1',
        periodId: 'p-open',
        employeeId: 'a',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 60,
      },
      {
        id: 's2',
        periodId: 'p-open',
        employeeId: 'b',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 60,
      },
    ]);
    depositsRepository.saveAll([
      {
        id: 'd1',
        periodId: 'p-open',
        amount: 20,
        date: '2026-03-26',
        createdAt: '2026-03-26T10:00:00.000Z',
      },
    ]);

    store.loadFromLocalStorage();
    store.removeDepositFromPeriod('p-open', 'd1');

    const updated = periodsRepository.getById('p-open');
    expect(updated?.carryOverIncluded).toBe(100);
    expect(updated?.totalTip).toBe(100);
    expect(updated?.tipPerWeek).toBe(25);

    const shares = sharesRepository.getByPeriodId('p-open');
    expect(shares).toHaveLength(2);
    expect(shares[0].amount + shares[1].amount).toBe(100);

    const deposits = depositsRepository.getByPeriodId('p-open');
    expect(deposits).toHaveLength(1);
    expect(deposits[0].amount).toBe(-20);
    expect(deposits[0].date).toBe('2026-03-26');
  });

  it('closes an open period with a provided end date and payout date', () => {
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 100,
        carryOverIncluded: 100,
        startDate: '2026-03-01',
        endDate: '2026-03-10',
        weeks: 2,
        payoutDate: null,
        tipPerWeek: 50,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 2,
        controlSum: 100,
        remainder: 0,
        createdAt: '2026-03-25T00:00:00.000Z',
        updatedAt: '2026-03-25T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      {
        id: 's1',
        periodId: 'p-open',
        employeeId: 'a',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 50,
      },
      {
        id: 's2',
        periodId: 'p-open',
        employeeId: 'b',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 50,
      },
    ]);

    store.loadFromLocalStorage();
    store.closePeriod('p-open', '2026-03-28', '2026-03-28');

    const closed = periodsRepository.getById('p-open');
    expect(closed?.payoutDate).toBe('2026-03-28');
    expect(closed?.endDate).toBe('2026-03-28');
    expect(closed?.weeks).toBe(4);
    expect(closed?.tipPerWeek).toBe(25);
  });

  it('updates open period to a live preview on load while keeping end date unset', () => {
    const todayIso = format(new Date(), 'yyyy-MM-dd');
    const expectedWeeks = calculateWeeksFromDateRange('2026-03-01', todayIso);
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 100,
        carryOverIncluded: 100,
        startDate: '2026-03-01',
        endDate: null,
        weeks: 1,
        payoutDate: null,
        tipPerWeek: 100,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 2,
        controlSum: 100,
        remainder: 0,
        createdAt: '2026-03-25T00:00:00.000Z',
        updatedAt: '2026-03-25T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      {
        id: 's1',
        periodId: 'p-open',
        employeeId: 'a',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 50,
      },
      {
        id: 's2',
        periodId: 'p-open',
        employeeId: 'b',
        sickUnits: 0,
        adjustedFactor: 1,
        amount: 50,
      },
    ]);

    store.loadFromLocalStorage();

    const current = periodsRepository.getById('p-open');
    expect(current?.endDate).toBeNull();
    expect(current?.weeks).toBe(expectedWeeks);
  });

  it('pays out a single employee from open period and logs it as negative deposit', () => {
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const depositsRepository = TestBed.inject(TipDepositsLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 100,
        carryOverIncluded: 100,
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        weeks: 4,
        payoutDate: null,
        tipPerWeek: 25,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 2,
        controlSum: 100,
        remainder: 0,
        createdAt: '2026-03-25T00:00:00.000Z',
        updatedAt: '2026-03-25T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      { id: 's1', periodId: 'p-open', employeeId: 'a', sickUnits: 0, adjustedFactor: 1, amount: 60 },
      { id: 's2', periodId: 'p-open', employeeId: 'b', sickUnits: 0, adjustedFactor: 1, amount: 40 },
    ]);

    store.loadFromLocalStorage();
    const payout = store.payoutEmployeeFromOpenPeriod('p-open', 'a', '2026-03-26');

    expect(payout).toBe(50);
    const updated = periodsRepository.getById('p-open');
    expect(updated?.carryOverIncluded).toBe(50);
    expect(updated?.totalTip).toBe(50);

    const deposits = depositsRepository.getByPeriodId('p-open');
    expect(deposits).toHaveLength(1);
    expect(deposits[0].amount).toBe(-50);
    expect(deposits[0].date).toBe('2026-03-26');
  });

  it('automatically creates a new period after closing, starting on the Monday after endDate', () => {
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    // endDate 2026-03-28 is a Saturday → next Monday is 2026-03-30
    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 100,
        carryOverIncluded: 100,
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        weeks: 4,
        payoutDate: null,
        tipPerWeek: 25,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 2,
        controlSum: 95,
        remainder: 5,
        createdAt: '2026-03-25T00:00:00.000Z',
        updatedAt: '2026-03-25T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      { id: 's1', periodId: 'p-open', employeeId: 'a', sickUnits: 0, adjustedFactor: 1, amount: 65 },
      { id: 's2', periodId: 'p-open', employeeId: 'b', sickUnits: 0, adjustedFactor: 0.5, amount: 30 },
    ]);

    const employees: Employee[] = [
      { id: 'a', name: 'Anna', weeklyHours: 40, baseFactor: 1, active: true, createdAt: '', updatedAt: '' },
      { id: 'b', name: 'Bea', weeklyHours: 20, baseFactor: 0.5, active: true, createdAt: '', updatedAt: '' },
    ];

    store.loadFromLocalStorage();
    const result = store.closePeriod('p-open', '2026-03-28', '2026-03-28', employees);

    expect(result.newPeriod).not.toBeNull();
    expect(result.newPeriod!.startDate).toBe('2026-03-30');
    expect(result.newPeriod!.payoutDate).toBeNull();
    expect(result.newPeriod!.previousPeriodId).toBe('p-open');

    const allPeriods = periodsRepository.getAll();
    expect(allPeriods).toHaveLength(2);

    const newPeriod = allPeriods.find((p) => p.id !== 'p-open')!;
    expect(newPeriod.startDate).toBe('2026-03-30');
    expect(newPeriod.payoutDate).toBeNull();
  });

  it('books carry-over as Übertrag deposit in the new period when remainder > 0', () => {
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const depositsRepository = TestBed.inject(TipDepositsLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 100,
        carryOverIncluded: 100,
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        weeks: 4,
        payoutDate: null,
        tipPerWeek: 25,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 2,
        controlSum: 95,
        remainder: 5,
        createdAt: '2026-03-25T00:00:00.000Z',
        updatedAt: '2026-03-25T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      { id: 's1', periodId: 'p-open', employeeId: 'a', sickUnits: 0, adjustedFactor: 1, amount: 65 },
      { id: 's2', periodId: 'p-open', employeeId: 'b', sickUnits: 0, adjustedFactor: 0.5, amount: 30 },
    ]);

    const employees: Employee[] = [
      { id: 'a', name: 'Anna', weeklyHours: 40, baseFactor: 1, active: true, createdAt: '', updatedAt: '' },
      { id: 'b', name: 'Bea', weeklyHours: 20, baseFactor: 0.5, active: true, createdAt: '', updatedAt: '' },
    ];

    store.loadFromLocalStorage();
    const result = store.closePeriod('p-open', '2026-03-28', '2026-03-28', employees);

    expect(result.newPeriod).not.toBeNull();
    expect(result.closedPeriod.remainder).toBe(5);
    const newPeriodId = result.newPeriod!.id;
    const newDeposits = depositsRepository.getByPeriodId(newPeriodId);
    expect(newDeposits).toHaveLength(1);
    expect(newDeposits[0].description).toBe('Übertrag');
    expect(newDeposits[0].amount).toBe(5);
    expect(newDeposits[0].date).toBe('2026-03-30');
  });

  it('creates new period starting on Monday when endDate is a Sunday', () => {
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    // 2026-07-06 is a Monday → next Monday after Sunday 2026-07-05 would be 2026-07-06
    // But endDate 2026-07-06 is a Monday, so next Monday = 2026-07-13
    // Let's use 2026-07-05 (Sunday) → next Monday = 2026-07-06
    periodsRepository.saveAll([
      {
        id: 'p-sunday',
        totalTip: 50,
        carryOverIncluded: 50,
        startDate: '2026-06-01',
        endDate: '2026-07-05',
        weeks: 5,
        payoutDate: null,
        tipPerWeek: 10,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 1,
        controlSum: 50,
        remainder: 0,
        createdAt: '2026-06-01T00:00:00.000Z',
        updatedAt: '2026-06-01T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      { id: 's1', periodId: 'p-sunday', employeeId: 'a', sickUnits: 0, adjustedFactor: 1, amount: 50 },
    ]);

    const employees: Employee[] = [
      { id: 'a', name: 'Anna', weeklyHours: 40, baseFactor: 1, active: true, createdAt: '', updatedAt: '' },
    ];

    store.loadFromLocalStorage();
    const result = store.closePeriod('p-sunday', '2026-07-05', '2026-07-05', employees);

    // 2026-07-05 is a Sunday → next Monday is 2026-07-06
    expect(result.newPeriod!.startDate).toBe('2026-07-06');
  });
});

describe('PeriodsStore syncCurrentPeriodShares', () => {
  const employee = (id: string, entryDate?: string): Employee => ({
    id,
    name: id,
    weeklyHours: 40,
    baseFactor: 1,
    active: true,
    entryDate,
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
  });

  it('adds a missing share and applies a changed entry date to the open period', () => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    const periodsRepository = TestBed.inject(PeriodsLocalStorageRepository);
    const sharesRepository = TestBed.inject(SharesLocalStorageRepository);
    const store = TestBed.inject(PeriodsStore);

    periodsRepository.saveAll([
      {
        id: 'p-open',
        totalTip: 1000,
        carryOverIncluded: 1000,
        startDate: '2026-03-01',
        endDate: '2026-03-28',
        weeks: 4,
        payoutDate: null,
        tipPerWeek: 250,
        trendPercent: 0,
        trendIcon: 'steady',
        totalAdjustedFactor: 1,
        controlSum: 1000,
        remainder: 0,
        createdAt: '2026-03-01T00:00:00.000Z',
        updatedAt: '2026-03-01T00:00:00.000Z',
      },
    ]);
    sharesRepository.saveAll([
      { id: 's1', periodId: 'p-open', employeeId: 'a', sickUnits: 0, adjustedFactor: 1, amount: 1000 },
    ]);
    store.loadFromLocalStorage();

    store.syncCurrentPeriodShares([employee('a'), employee('b', '2026-03-15')]);

    const shares = sharesRepository.getByPeriodId('p-open');
    expect(shares).toHaveLength(2);
    expect(shares.find((s) => s.employeeId === 'b')!.adjustedFactor).toBe(0.5);

    store.syncCurrentPeriodShares([employee('a'), employee('b', '2026-03-01')]);

    expect(sharesRepository.getByPeriodId('p-open').find((s) => s.employeeId === 'b')!.adjustedFactor).toBe(1);
  });
});
