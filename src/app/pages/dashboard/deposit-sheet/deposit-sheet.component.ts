import { Component, ChangeDetectionStrategy, HostListener, computed, effect, inject, input, output, signal } from '@angular/core';
import { PeriodsStore } from '../../../core/stores/periods.store';
import { ActionSheetComponent } from '../../../shared/components/action-sheet/action-sheet.component';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';

@Component({
  selector: 'app-deposit-sheet',
  standalone: true,
  imports: [ActionSheetComponent],
  templateUrl: './deposit-sheet.component.html',
  styleUrl: './deposit-sheet.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepositSheetComponent {
  private readonly periodsStore = inject(PeriodsStore);

  readonly isOpen = input<boolean>(false);
  readonly closed = output<void>();

  readonly todaySubtitle = format(new Date(), "'Heute,' dd. MMMM yyyy", { locale: de });

  private readonly currentPeriod = this.periodsStore.currentPeriod;
  readonly totalTip = computed(() => this.currentPeriod()?.carryOverIncluded ?? 0);

  private readonly depositEuros = signal('');
  readonly depositCents = signal<string | null>(null);

  readonly depositAmount = computed(() => {
    const euros = this.depositEuros() === '' ? 0 : parseInt(this.depositEuros(), 10);
    const cents = this.depositCents();
    const centsValue = cents === null ? 0 : parseInt(cents.padEnd(2, '0'), 10);
    return euros + centsValue / 100;
  });

  readonly depositDisplay = computed(() => {
    const euros = this.depositEuros() === '' ? 0 : parseInt(this.depositEuros(), 10);
    const eurosFormatted = euros.toLocaleString('de-DE');
    const cents = this.depositCents();
    return cents === null ? eurosFormatted : `${eurosFormatted},${cents}`;
  });

  readonly afterDepositAmount = computed(() => this.totalTip() + this.depositAmount());

  constructor() {
    effect(() => {
      if (this.isOpen()) {
        this.depositEuros.set('');
        this.depositCents.set(null);
      }
    });
  }

  // No focusable <input> backs the deposit amount, so listening on the document
  // (instead of binding to an element) lets desktop users type digits without
  // ever triggering the mobile soft keyboard.
  @HostListener('document:keydown', ['$event'])
  onDepositKeydown(event: KeyboardEvent): void {
    if (!this.isOpen()) return;
    if (event.key >= '0' && event.key <= '9') {
      event.preventDefault();
      this.onNumPad(event.key);
    } else if (event.key === ',' || event.key === '.') {
      event.preventDefault();
      this.onNumPad(',');
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      this.onNumPad('backspace');
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (this.depositAmount() > 0) this.submitDeposit();
    }
  }

  onNumPad(key: string): void {
    if (key === 'backspace') {
      const cents = this.depositCents();
      if (cents !== null) {
        this.depositCents.set(cents.length > 0 ? cents.slice(0, -1) : null);
      } else {
        this.depositEuros.update(d => d.slice(0, -1));
      }
      return;
    }
    if (key === ',') {
      if (this.depositCents() === null) this.depositCents.set('');
      return;
    }
    if (this.depositCents() !== null) {
      if (this.depositCents()!.length >= 2) return;
      this.depositCents.update(d => (d ?? '') + key);
      return;
    }
    const current = this.depositEuros();
    if (current.length >= 6) return;
    if (current === '' && key === '0') return;
    this.depositEuros.update(d => d + key);
  }

  submitDeposit(): void {
    const period = this.currentPeriod();
    const amount = this.depositAmount();
    if (!period || amount <= 0) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    this.periodsStore.addDepositToPeriod(period.id, amount, today);
    this.closed.emit();
  }

  formatCurrency(value: number): string {
    return value.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
