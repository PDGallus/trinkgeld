import { TestBed } from '@angular/core/testing';
import { DashboardComponent } from './dashboard.component';

function dispatchKey(key: string): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
}

function createComponent() {
  TestBed.configureTestingModule({ imports: [DashboardComponent] });
  const fixture = TestBed.createComponent(DashboardComponent);
  fixture.detectChanges();
  return fixture;
}

describe('DashboardComponent deposit amount input', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('fills the euro part digit by digit before a comma is pressed', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();

    component.onNumPad('1');
    component.onNumPad('4');
    component.onNumPad('0');

    expect(component.depositDisplay()).toBe('140');
    expect(component.depositAmount()).toBe(140);
  });

  it('blocks a leading zero for the euro part', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();

    component.onNumPad('0');

    expect(component.depositDisplay()).toBe('0');
    expect(component.depositAmount()).toBe(0);
  });

  it('enters cent mode after a comma and fills cents left to right', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();
    component.onNumPad('1');
    component.onNumPad('4');
    component.onNumPad('0');

    component.onNumPad(',');
    expect(component.depositDisplay()).toBe('140,');
    expect(component.depositAmount()).toBe(140);

    component.onNumPad('5');
    expect(component.depositDisplay()).toBe('140,5');
    expect(component.depositAmount()).toBeCloseTo(140.5);

    component.onNumPad('5');
    expect(component.depositDisplay()).toBe('140,55');
    expect(component.depositAmount()).toBeCloseTo(140.55);
  });

  it('ignores further digits once two cent digits are entered', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();
    component.onNumPad('1');
    component.onNumPad(',');
    component.onNumPad('5');
    component.onNumPad('5');

    component.onNumPad('9');

    expect(component.depositDisplay()).toBe('1,55');
    expect(component.depositAmount()).toBeCloseTo(1.55);
  });

  it('ignores a second comma once cent mode is active', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();
    component.onNumPad('1');
    component.onNumPad(',');

    component.onNumPad(',');

    expect(component.depositDisplay()).toBe('1,');
    expect(component.depositCents()).toBe('');
  });

  it('unwinds backspace from cent digits, then the comma, then euro digits', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();
    for (const key of ['1', '4', '0', ',', '5', '5']) component.onNumPad(key);
    expect(component.depositDisplay()).toBe('140,55');

    component.onNumPad('backspace');
    expect(component.depositDisplay()).toBe('140,5');

    component.onNumPad('backspace');
    expect(component.depositDisplay()).toBe('140,');

    component.onNumPad('backspace');
    expect(component.depositDisplay()).toBe('140');
    expect(component.depositCents()).toBeNull();

    component.onNumPad('backspace');
    component.onNumPad('backspace');
    component.onNumPad('backspace');
    expect(component.depositDisplay()).toBe('0');
    expect(component.depositAmount()).toBe(0);
  });

  it('resets euro and cent state whenever the deposit sheet is (re)opened', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();
    component.onNumPad('1');
    component.onNumPad(',');
    component.onNumPad('5');

    component.openDepositSheet();

    expect(component.depositDisplay()).toBe('0');
    expect(component.depositCents()).toBeNull();
    expect(component.depositAmount()).toBe(0);
  });
});

describe('DashboardComponent deposit keyboard shortcuts', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('ignores keystrokes while the deposit sheet is closed', () => {
    const { componentInstance: component } = createComponent();

    dispatchKey('5');

    expect(component.depositDisplay()).toBe('0');
  });

  it('routes digit keys into the euro part while the sheet is open', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();

    dispatchKey('1');
    dispatchKey('4');
    dispatchKey('0');

    expect(component.depositDisplay()).toBe('140');
  });

  it('routes both comma and period keys into cent mode', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();
    dispatchKey('1');

    dispatchKey('.');

    expect(component.depositDisplay()).toBe('1,');
    expect(component.depositCents()).toBe('');
  });

  it('routes the Backspace key into onNumPad', () => {
    const { componentInstance: component } = createComponent();
    component.openDepositSheet();
    dispatchKey('1');
    dispatchKey('4');

    dispatchKey('Backspace');

    expect(component.depositDisplay()).toBe('1');
  });

  it('submits the deposit on Enter when the amount is greater than 0', () => {
    const { componentInstance: component } = createComponent();
    const submitSpy = vi.spyOn(component, 'submitDeposit');
    component.openDepositSheet();
    dispatchKey('1');

    dispatchKey('Enter');

    expect(submitSpy).toHaveBeenCalledOnce();
  });

  it('does not submit on Enter when the amount is 0', () => {
    const { componentInstance: component } = createComponent();
    const submitSpy = vi.spyOn(component, 'submitDeposit');
    component.openDepositSheet();

    dispatchKey('Enter');

    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('does not submit on Enter while the deposit sheet is closed', () => {
    const { componentInstance: component } = createComponent();
    const submitSpy = vi.spyOn(component, 'submitDeposit');

    dispatchKey('Enter');

    expect(submitSpy).not.toHaveBeenCalled();
  });
});
