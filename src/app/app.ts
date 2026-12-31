import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterOutlet } from '@angular/router';
import { filter, fromEvent, startWith, switchMap } from 'rxjs';
import { AuthService } from './core/auth/auth.service';
import { Locale } from './core/locale';
import { ToastViewport } from './shared/toast-viewport';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastViewport],
  templateUrl: './app.html',
})
export class App {
  protected readonly navigation = inject(Router).currentNavigation;
  protected readonly previewDemo = (() => {
    const hostname = inject(DOCUMENT).defaultView?.location.hostname ?? '';

    return hostname.endsWith('.trycloudflare.com') || hostname.endsWith('.onrender.com');
  })();

  constructor() {
    inject(Locale);
    const window = inject(DOCUMENT).defaultView;
    const auth = inject(AuthService);
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (window)
        fromEvent(window, 'focus')
          .pipe(
            startWith(null),
            filter((event) => event !== null || auth.state().kind === 'initializing'),
            switchMap(() => auth.refresh()),
            takeUntilDestroyed(destroy),
          )
          .subscribe();
    });
  }
}
