import { Component, ChangeDetectionStrategy, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PeriodsStore } from '../../core/stores/periods.store';
import { EmployeesStore } from '../../core/stores/employees.store';
import { TipDepositsLocalStorageRepository } from '../../core/repositories/tip-deposits-local-storage.repository';
import { DepositSheetComponent } from './deposit-sheet/deposit-sheet.component';
import { PayoutSheetComponent } from './payout-sheet/payout-sheet.component';
import { BackupService } from '../../core/services/backup.service';
import { TipDeposit } from '../../core/models';
import { format, isToday, isYesterday } from 'date-fns';
import { de } from 'date-fns/locale';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, DepositSheetComponent, PayoutSheetComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent {
  private readonly periodsStore = inject(PeriodsStore);
  private readonly employeesStore = inject(EmployeesStore);
  private readonly depositsRepo = inject(TipDepositsLocalStorageRepository);
  private readonly backupService = inject(BackupService);

  readonly currentPeriod = this.periodsStore.currentPeriod;

  readonly totalTip = computed(() => this.currentPeriod()?.carryOverIncluded ?? 0);

  readonly trendPercent = computed(() => this.currentPeriod()?.trendPercent ?? 0);
  readonly trendIcon = computed(() => this.currentPeriod()?.trendIcon ?? 'steady');

  readonly activeWeeks = computed(() => {
    const period = this.currentPeriod();
    if (!period) return 0;
    return period.weeks;
  });

  readonly periodStartDateDisplay = computed(() => {
    const period = this.currentPeriod();
    if (!period) return '';
    return format(new Date(period.startDate), 'dd. MMM', { locale: de });
  });

  readonly activeEmployeesCount = computed(() =>
    this.employeesStore.employees().filter(e => e.active).length
  );

  readonly averagePerWeek = computed(() => {
    const period = this.currentPeriod();
    return period?.tipPerWeek ?? 0;
  });

  readonly showAllDeposits = signal(false);

  private readonly periodDeposits = computed(() => {
    const period = this.currentPeriod();
    return period ? this.depositsRepo.getByPeriodId(period.id) : [];
  });

  readonly recentDeposits = computed(() => {
    const deposits = this.periodDeposits();
    return this.showAllDeposits() ? deposits : deposits.slice(0, 5);
  });

  readonly hasMoreDeposits = computed(() => this.periodDeposits().length > 5);

  readonly isDepositSheetOpen = signal(false);
  readonly isPayoutSheetOpen = signal(false);

  openDepositSheet(): void {
    this.isDepositSheetOpen.set(true);
  }

  closeDepositSheet(): void {
    this.isDepositSheetOpen.set(false);
  }

  openPayoutSheet(): void {
    this.isPayoutSheetOpen.set(true);
  }

  closePayoutSheet(): void {
    this.isPayoutSheetOpen.set(false);
  }

  getDepositLabel(deposit: TipDeposit): string {
    if (deposit.description) return deposit.description;
    if (deposit.id.includes('-employee-exit-')) return 'Austrittszahlung';
    if (deposit.id.includes('-delete-')) return 'Einzahlung storniert';
    return 'Barzahlung';
  }

  formatDepositDate(dateIso: string): string {
    const d = new Date(dateIso);
    if (isToday(d)) {
      return `Heute, ${format(d, 'HH:mm')}`;
    }
    if (isYesterday(d)) {
      return `Gestern, ${format(d, 'HH:mm')}`;
    }
    return format(d, 'dd.MM.yyyy, HH:mm');
  }

  getTrendClass(icon: string): string {
    if (icon === 'up') return 'text-green-600';
    if (icon === 'down') return 'text-red-600';
    return 'text-gray-500';
  }

  getTrendIcon(icon: string): string {
    if (icon === 'up') return 'trending_up';
    if (icon === 'down') return 'trending_down';
    return 'trending_flat';
  }

  getTrendText(percent: number, icon: string): string {
    if (icon === 'steady' || percent === 0) return 'Keine Veränderung';
    const sign = icon === 'up' ? '+' : '-';
    return `${sign}${percent}% diesen Monat`;
  }

  formatCurrency(value: number): string {
    return value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // --- Export / Import ---
  readonly importError = signal<string | null>(null);

  exportBackup(): void {
    const json = this.backupService.exportAsJson();
    const date = format(new Date(), 'yyyy-MM-dd');
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trinkgeldkasse-backup-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  onImportFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.importError.set(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        this.backupService.importFromJsonText(reader.result as string);
        this.periodsStore.loadFromLocalStorage();
        this.employeesStore.loadFromLocalStorage();
      } catch (err) {
        this.importError.set(err instanceof Error ? err.message : 'Import fehlgeschlagen.');
      }
      input.value = '';
    };
    reader.readAsText(file);
  }
}
