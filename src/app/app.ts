import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { ToastViewport } from './shared/toast-viewport';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastViewport],
  templateUrl: './app.html',
})
export class App {
  protected readonly navigation = inject(Router).currentNavigation;
}
