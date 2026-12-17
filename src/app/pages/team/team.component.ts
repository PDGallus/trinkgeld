import { Component, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { format, parseISO } from 'date-fns';
import { DEFAULT_SETTINGS } from '../../core/defaults';
import { calculateBaseFactorFromHours } from '../../core/utils/period-calculation';
import { EmployeesStore } from '../../core/stores/employees.store';
import { PeriodsStore } from '../../core/stores/periods.store';
import { Employee } from '../../core/models';
import { ActionSheetComponent } from '../../shared/components/action-sheet/action-sheet.component';
import { TextInputComponent } from '../../shared/components/forms/text-input/text-input.component';
import { NumberInputComponent } from '../../shared/components/forms/number-input/number-input.component';
import { CalendarComponent } from '../../shared/components/calendar/calendar.component';

@Component({
  selector: 'app-team-page',
  standalone: true,
  imports: [
    CommonModule,
    ActionSheetComponent,
    TextInputComponent,
    NumberInputComponent,
    CalendarComponent,
  ],
  templateUrl: './team.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./team.component.css'],
})
export class TeamComponent {
  isAddEmployeeSheetOpen = signal(false);
  editingEmployeeId = signal<string | null>(null);

  newEmployeeName = signal<string>('');
  newEmployeeHours = signal<number | null>(null);
  newEmployeeEntryDate = signal<Date | null>(new Date());

  flowMode = signal<'none' | 'pause' | 'exit'>('none');
  selectedPauseDate = signal<Date | null>(new Date());

  editingEmployee = computed(() => {
    const id = this.editingEmployeeId();
    if (!id) return null;
    return this.employeesStore.employees().find((e) => e.id === id) || null;
  });

  sheetTitle = computed(() =>
    this.editingEmployeeId() ? 'Mitarbeiter bearbeiten' : 'Mitarbeiter hinzufügen',
  );
  submitLabel = computed(() =>
    this.editingEmployeeId() ? 'Änderungen speichern' : 'Mitarbeiter hinzufügen',
  );

  /** Validierungsfehler des Formulars; null, solange es abgeschickt werden kann. */
  formError = computed<string | null>(() => {
    const name = this.newEmployeeName().trim();
    const hours = this.newEmployeeHours();
    if (!name || hours === null) return null;

    const editId = this.editingEmployeeId();
    const duplicate = this.employeesStore
      .employees()
      .some((e) => e.id !== editId && e.name.trim().toLowerCase() === name.toLowerCase());
    if (duplicate) return 'Ein Mitarbeiter mit diesem Namen existiert bereits.';
    if (hours <= 0) return 'Wochenstunden müssen größer als 0 sein.';
    return null;
  });

  canSubmit = computed(
    () => !!this.newEmployeeName().trim() && this.newEmployeeHours() !== null && !this.formError(),
  );

  constructor(
    public employeesStore: EmployeesStore,
    public periodsStore: PeriodsStore,
  ) {}

  getInitials(name: string): string {
    if (!name) return '??';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  }

  openEmployeeSheet(employee?: Employee): void {
    if (employee) {
      this.editingEmployeeId.set(employee.id);
      this.newEmployeeName.set(employee.name);
      this.newEmployeeHours.set(employee.weeklyHours);
      this.newEmployeeEntryDate.set(employee.entryDate ? parseISO(employee.entryDate) : null);
    } else {
      this.editingEmployeeId.set(null);
      this.newEmployeeName.set('');
      this.newEmployeeHours.set(null);
      this.newEmployeeEntryDate.set(new Date());
    }
    this.isAddEmployeeSheetOpen.set(true);
  }

  closeEmployeeSheet(): void {
    this.isAddEmployeeSheetOpen.set(false);
    this.editingEmployeeId.set(null);
    this.newEmployeeName.set('');
    this.newEmployeeHours.set(null);
    this.newEmployeeEntryDate.set(new Date());
    this.flowMode.set('none');
  }

  submitEmployee(): void {
    if (!this.canSubmit()) return;
    const name = this.newEmployeeName().trim();
    const hours = this.newEmployeeHours()!;
    const entryDate = this.newEmployeeEntryDate();
    const baseFactor = calculateBaseFactorFromHours(hours, DEFAULT_SETTINGS.referenceWeeklyHours);

    const editId = this.editingEmployeeId();
    if (editId) {
      this.employeesStore.updateEmployee(editId, {
        name: name,
        weeklyHours: hours,
        baseFactor,
      });
      const current = this.editingEmployee();
      if (current && entryDate) {
        const next = format(entryDate, 'yyyy-MM-dd');
        const previous = current.entryDate ? format(parseISO(current.entryDate), 'yyyy-MM-dd') : null;
        if (next !== previous) {
          this.employeesStore.changeEntryDate(current.id, next);
        }
      }
    } else {
      this.employeesStore.addEmployee({
        name: name,
        weeklyHours: hours,
        baseFactor,
        entryDate: format(entryDate ?? new Date(), 'yyyy-MM-dd'),
      });
    }

    this.periodsStore.syncCurrentPeriodShares(this.employeesStore.employees());
    this.closeEmployeeSheet();
  }

  startPauseFlow(): void {
    this.flowMode.set('pause');
    this.selectedPauseDate.set(new Date());
  }

  startExitFlow(): void {
    this.flowMode.set('exit');
    this.selectedPauseDate.set(new Date());
  }

  cancelFlow(): void {
    this.flowMode.set('none');
  }

  confirmFlow(): void {
    const employee = this.editingEmployee();
    const selectedDate = this.selectedPauseDate();
    if (employee && selectedDate) {
      const date = format(selectedDate, 'yyyy-MM-dd');
      if (this.flowMode() === 'pause') {
        this.employeesStore.setEmployeeActive(employee.id, false, date);
      } else if (this.flowMode() === 'exit') {
        this.employeesStore.setEmployeeResigned(employee.id, date);
        const currentPeriod = this.periodsStore.currentPeriod();
        if (currentPeriod) {
          this.periodsStore.payoutEmployeeFromOpenPeriod(
            currentPeriod.id,
            employee.id,
            date,
            `Austritt ${employee.name}`,
          );
        }
      }
      this.closeEmployeeSheet();
    }
  }

  reactivateEmployee(): void {
    const employee = this.editingEmployee();
    if (employee) {
      this.employeesStore.setEmployeeActive(employee.id, true);
      this.closeEmployeeSheet();
    }
  }

  deleteEmployee(): void {
    const editId = this.editingEmployeeId();
    if (editId) {
      this.employeesStore.deleteEmployee(editId);
      this.closeEmployeeSheet();
    }
  }
}
