import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../core/auth/auth.service';
import { Feedback } from '../core/feedback/feedback.service';
import { VerificationPanel } from '../features/dashboard/verification-panel';
import { ToastViewport } from './toast-viewport';

describe('Marketplace feedback', () => {
  it('renders deduplicated errors with a dismissible alert', async () => {
    const fixture = TestBed.createComponent(ToastViewport);
    const feedback = TestBed.inject(Feedback);
    feedback.show('invalid', 'error');
    feedback.show('invalid', 'error');
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('[role="alert"]')).toHaveLength(1);
    host.querySelector('button')?.click();
    await fixture.whenStable();
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  it('deduplicates the same notification event but keeps separate events visible', () => {
    const feedback = TestBed.inject(Feedback);
    feedback.show('contactRequestReceived', 'info', 'notification:1');
    feedback.show('contactRequestReceived', 'info', 'notification:1');
    feedback.show('contactRequestReceived', 'info', 'notification:2');
    expect(feedback.notices()).toHaveLength(2);
  });

  it('initializes CSRF and shows confirmation only after Laravel accepts the request', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: { user: () => ({ id: 1 }), marketplaceEligible: () => false },
        },
      ],
    });
    const panel = TestBed.createComponent(VerificationPanel);
    await panel.whenStable();
    const http = TestBed.inject(HttpTestingController);
    const feedback = TestBed.inject(Feedback);
    (panel.nativeElement as HTMLElement).querySelector('button')?.click();
    http.expectOne({ method: 'GET', url: '/sanctum/csrf-cookie' }).flush(null);
    const request = http.expectOne({
      method: 'POST',
      url: '/api/v1/email/verification-notification',
    });
    expect(feedback.notices()).toHaveLength(0);
    request.flush({ message: 'Verification accepted.' });
    expect(feedback.notices().map(({ message }) => message)).toEqual(['verificationSent']);
    http.verify();
  });
});
