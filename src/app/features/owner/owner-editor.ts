import { Directive } from '@angular/core';
import { OwnerPage } from './owner-page';

@Directive({
  host: {
    '(window:beforeunload)': 'beforeUnload($event)',
    '(window:aqar:before-language-reload)': 'beforeLanguageReload($event)',
  },
})
export abstract class OwnerEditor extends OwnerPage {
  private languageReloadConfirmed = false;
  protected abstract dirty(): boolean;

  mayLeave() {
    return (
      !this.auth.user() ||
      (!this.dirty() && !this.busy()) ||
      window.confirm(
        this.tr(
          'هل تريد المغادرة؟ قد تفقد تغييراتك غير المحفوظة.',
          'Leave this page? Unsaved changes may be lost.',
        ),
      )
    );
  }

  protected beforeUnload(event: BeforeUnloadEvent) {
    if (!this.languageReloadConfirmed && this.auth.user() && (this.dirty() || this.busy()))
      event.preventDefault();
  }

  protected beforeLanguageReload(event: Event) {
    if (!this.mayLeave()) event.preventDefault();
    else this.languageReloadConfirmed = true;
  }
}
