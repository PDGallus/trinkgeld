import { Component, ChangeDetectionStrategy, computed, effect, inject, input, output, signal } from '@angular/core';
import { EmployeesStore } from '../../../core/stores/employees.store';
import { PeriodDetailStore } from '../../../core/stores/period-detail.store';
import { PeriodsStore } from '../../../core/stores/periods.store';
import { PayoutShare } from '../../../core/models';
import { ActionSheetComponent } from '../../../shared/components/action-sheet/action-sheet.component';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';

@Component({
  selector: 'app-payout-sheet',
  standalone: true,
  imports: [ActionSheetComponent],
  templateUrl: './payout-sheet.component.html',
  styleUrl: './payout-sheet.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayoutSheetComponent {
  private readonly periodsStore = inject(PeriodsStore);
  private readonly employeesStore = inject(EmployeesStore);
  private readonly periodDetailStore = inject(PeriodDetailStore);

  readonly isOpen = input<boolean>(false);
  readonly closed = output<void>();

  readonly currentPeriod = this.periodsStore.currentPeriod;

  readonly expandedEmployeeId = signal<string | null>(null);

  readonly payoutPeriod = this.periodDetailStore.period;
  readonly payoutShares = this.periodDetailStore.shares;
  readonly payoutEmployees = this.periodDetailStore.employees;

  readonly payoutRows = computed(() => {
    const employees = this.payoutEmployees();
    const shares = this.payoutShares();
    const period = this.payoutPeriod();

    return shares
      .map((share) => {
        const employee = employees.find(e => e.id === share.employeeId);
        if (!employee) return null;
        return {
          share,
          employee,
          totalHours: Math.round(employee.weeklyHours * (period?.weeks ?? 1) * 10) / 10,
          employmentType: this.getEmploymentType(employee.weeklyHours),
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort((a, b) => b.employee.weeklyHours - a.employee.weeklyHours);
  });

  readonly payoutTotal = computed(() => this.payoutPeriod()?.carryOverIncluded ?? 0);
  readonly payoutControlSum = computed(() => this.payoutPeriod()?.controlSum ?? 0);
  readonly payoutRemainder = computed(() => this.payoutPeriod()?.remainder ?? 0);

  readonly payoutDateRange = computed(() => {
    const period = this.payoutPeriod();
    if (!period) return '';
    const start = format(new Date(period.startDate), 'dd. MMM', { locale: de });
    const end = format(new Date(), 'dd. MMM yyyy', { locale: de });
    return `${start} – ${end}`;
  });

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        const period = this.currentPeriod();
        if (period) {
          this.periodDetailStore.setPeriodId(period.id);
          this.periodDetailStore.load();
        }
        this.expandedEmployeeId.set(null);
      }
    });
  }

  togglePayoutEmployee(employeeId: string): void {
    this.expandedEmployeeId.update(id => id === employeeId ? null : employeeId);
  }

  adjustSickWeeks(employeeId: string, share: PayoutShare, delta: number): void {
    const next = Math.max(0, share.sickUnits + delta);
    this.periodDetailStore.updateShare(employeeId, { sickUnits: next });
  }

  submitPayout(): void {
    const period = this.currentPeriod();
    if (!period) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    const employees = this.employeesStore.employees();
    this.periodsStore.closePeriod(period.id, today, today, employees);
    this.closed.emit();
  }

  formatCurrency(value: number): string {
    return value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  formatHours(hours: number): string {
    return hours.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }

  formatFactor(factor: number): string {
    return factor.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }

  private getEmploymentType(weeklyHours: number): string {
    if (weeklyHours >= 35) return 'Vollzeit';
    if (weeklyHours >= 15) return 'Teilzeit';
    return 'Aushilfe';
  }
}
