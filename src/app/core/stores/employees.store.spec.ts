import { TestBed } from '@angular/core/testing';
import { EmployeesStore } from './employees.store';

describe('EmployeesStore changeEntryDate', () => {
  let store: EmployeesStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    store = TestBed.inject(EmployeesStore);
    store.loadFromLocalStorage();
    store.addEmployee({ name: 'Test', weeklyHours: 40, baseFactor: 1, entryDate: '2026-03-01' });
  });

  const added = () => store.employees().find((e) => e.name === 'Test')!;

  it('logs a later date (share decreases) with previous and new value', () => {
    store.changeEntryDate(added().id, '2026-03-15');

    expect(added().entryDate).toBe('2026-03-15');
    expect(added().entryDateHistory).toHaveLength(1);
    expect(added().entryDateHistory![0]).toMatchObject({ from: '2026-03-01', to: '2026-03-15' });
  });

  it('logs an earlier date (share increases) and keeps earlier entries', () => {
    store.changeEntryDate(added().id, '2026-03-15');
    store.changeEntryDate(added().id, '2026-02-01');

    expect(added().entryDateHistory!.map((c) => [c.from, c.to])).toEqual([
      ['2026-03-01', '2026-03-15'],
      ['2026-03-15', '2026-02-01'],
    ]);
  });

  it('logs setting a date on an employee without one', () => {
    const legacy = store.employees().find((e) => e.id === 'angi')!;
    store.changeEntryDate(legacy.id, '2026-04-01');

    expect(store.employees().find((e) => e.id === 'angi')!.entryDateHistory![0]).toMatchObject({
      from: null,
      to: '2026-04-01',
    });
  });

  it('does nothing and logs nothing when the date is unchanged', () => {
    store.changeEntryDate(added().id, '2026-03-01');

    expect(added().entryDateHistory).toBeUndefined();
  });
});
