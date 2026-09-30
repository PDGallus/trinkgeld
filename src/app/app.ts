import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { EmployeesStore } from './core/stores/employees.store';
import { PeriodsStore } from './core/stores/periods.store';
import { BottomNavComponent } from './components/bottom-nav/bottom-nav.component';

@Component({
  selector: 'app-root',
  imports: [BottomNavComponent, RouterOutlet],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './app.css',
})
export class App implements OnInit {
  constructor(
    private readonly employeesStore: EmployeesStore,
    private readonly periodsStore: PeriodsStore,
  ) {}

  ngOnInit(): void {
    this.employeesStore.loadFromLocalStorage();
    this.periodsStore.loadFromLocalStorage();
  }
}
