import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, Observable, of, switchMap } from 'rxjs';
import { ApiService, SignupRequest } from '../../core/api/api.service';
import { apiError } from '../../core/api/api-error';
import { Locale } from '../../core/locale';
import { AuthService } from '../../core/auth/auth.service';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { PasswordField } from '../../shared/password-field';
import { passwordPolicy, passwordRequirements } from './password-policy';
import { BrandLogo } from '../../shared/brand-logo';

type Field = keyof SignupRequest;
type Message = Parameters<Locale['t']>[0];

const roles = [
  { value: 'seeker', title: 'seekerType', description: 'seekerTypeDescription', icon: 'pi-search' },
  { value: 'owner', title: 'ownerType', description: 'ownerTypeDescription', icon: 'pi-home' },
  {
    value: 'company',
    title: 'companySignupType',
    description: 'companySignupDescription',
    icon: 'pi-building',
  },
] as const;

@Component({
  imports: [ReactiveFormsModule, RouterLink, BrandLogo, PasswordField],
  templateUrl: './signup.component.html',
  styleUrl: './signup.component.css',
})
export class SignupComponent {
  protected readonly locale = inject(Locale);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly permissions = inject(AuthPermissions);
  private readonly router = inject(Router);
  protected readonly passwordRequirements = passwordRequirements;
  private readonly destroy = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly roles = roles;
  protected readonly nameFields = ['first_name', 'last_name'] as const;
  protected readonly step = signal<'role' | 'details' | 'done'>('role');
  protected readonly pending = signal(false);
  protected readonly attempted = signal(false);
  protected readonly message = signal<Message | null>(null);
  private readonly rejected = signal<Partial<Record<Field, Message>>>({});
  protected readonly form = this.fb.group({
    account_type: this.fb.control<SignupRequest['account_type'] | ''>('', Validators.required),
    first_name: ['', [Validators.required, Validators.maxLength(100)]],
    last_name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    phone: ['', Validators.maxLength(32)],
    password: ['', [Validators.required, passwordPolicy]],
    password_confirmation: ['', Validators.required],
  });

  constructor() {
    for (const field of Object.keys(this.form.controls) as Field[]) {
      const changes: Observable<string> = this.form.controls[field].valueChanges;
      changes.pipe(takeUntilDestroyed(this.destroy)).subscribe(() => {
        this.rejected.update((errors) => {
          const next = { ...errors };
          delete next[field];
          if (field === 'password') delete next.password_confirmation;
          return next;
        });
      });
    }
  }

  protected selectedRole() {
    return this.roles.find((role) => role.value === this.form.controls.account_type.value);
  }

  protected fieldError(field: Field): Message | null {
    const server = this.rejected()[field];
    if (server) return server;
    const control = this.form.controls[field];
    if (!control.touched && !this.attempted()) return null;

    if (control.hasError('required')) {
      if (field === 'account_type') return 'signupChooseRole';
      if (field === 'first_name') return 'signupFirstRequired';
      if (field === 'last_name') return 'signupLastRequired';
      if (field === 'password_confirmation') return 'signupConfirmRequired';
      if (field === 'password') return 'passwordRequired';
      return 'emailInvalid';
    }
    if (field === 'email' && control.invalid) return 'emailInvalid';
    if (field === 'password' && control.invalid) return 'signupPasswordRejected';
    if (control.hasError('maxlength'))
      return field === 'phone' ? 'signupPhoneLength' : 'signupNameLength';
    if (field === 'password_confirmation' && control.value !== this.form.controls.password.value)
      return 'passwordMismatch';
    return null;
  }

  protected changeRole() {
    this.attempted.set(false);
    this.message.set(null);
    this.step.set('role');
    this.focus('h1');
  }

  protected submit() {
    if (this.pending() || this.step() === 'done') return;
    this.message.set(null);
    this.attempted.set(true);
    const accountType = this.form.controls.account_type.value;
    if (!roles.some((role) => role.value === accountType) || !accountType) {
      this.focus('[formControlName="account_type"]');
      return;
    }
    if (this.step() === 'role') {
      this.attempted.set(false);
      this.step.set('details');
      this.focus('h1');
      return;
    }

    const value = this.form.getRawValue();
    this.form.patchValue(
      {
        first_name: value.first_name.trim(),
        last_name: value.last_name.trim(),
        email: value.email.trim().toLowerCase(),
        phone: value.phone.trim(),
      },
      { emitEvent: false },
    );
    if (
      this.form.invalid ||
      this.fieldError('password_confirmation') ||
      Object.keys(this.rejected()).length
    ) {
      this.message.set('signupFields');
      this.focus('[aria-invalid="true"]');
      return;
    }

    const normalized = this.form.getRawValue();
    const request: SignupRequest = {
      account_type: accountType,
      first_name: normalized.first_name,
      last_name: normalized.last_name,
      email: normalized.email,
      phone: normalized.phone || null,
      password: value.password,
      password_confirmation: value.password_confirmation,
    };
    this.pending.set(true);
    this.api
      .csrf()
      .pipe(
        switchMap(() => this.api.register(request)),
        switchMap((response) => (response.status === 201 ? this.auth.refresh() : of(null))),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: (user) => {
          if (!user) {
            this.message.set('signupStatusUnknown');
            this.focus('#signup-status');
            return;
          }
          this.form.reset();
          void this.router.navigateByUrl(this.permissions.landing(), { replaceUrl: true });
        },
        error: (error: unknown) => this.handleError(error),
      });
  }

  private handleError(error: unknown) {
    if (error instanceof HttpErrorResponse && error.status === 422) {
      const fields: unknown = error.error?.errors;
      const mapped: Partial<Record<Field, Message>> = {};
      if (fields !== null && typeof fields === 'object') {
        for (const field of Object.keys(this.form.controls) as Field[]) {
          const messages: unknown = (fields as Record<string, unknown>)[field];
          if (!Array.isArray(messages) || !messages.some((message) => typeof message === 'string'))
            continue;
          if (field === 'email' && messages.includes('The email has already been taken.'))
            mapped.email = 'signupEmailTaken';
          else if (
            field === 'password' &&
            messages.includes('The password field confirmation does not match.')
          )
            mapped.password_confirmation = 'passwordMismatch';
          else
            mapped[field] = field === 'password' ? 'signupPasswordRejected' : 'signupFieldRejected';
        }
      }
      this.rejected.set(mapped);
      if (mapped.account_type) {
        this.form.controls.account_type.reset('', { emitEvent: false });
        this.changeRole();
        this.focus('[formControlName="account_type"]');
      } else {
        this.message.set(Object.keys(mapped).length ? 'signupFields' : 'invalid');
        this.focus(Object.keys(mapped).length ? '[aria-invalid="true"]' : '#signup-status');
      }
      return;
    }
    const kind = apiError(error);
    this.message.set(
      kind === 'expired'
        ? 'signupRetrySession'
        : kind === 'guest'
          ? 'signupSession'
          : kind === 'network' || kind === 'unavailable' || kind === 'serverError'
            ? 'signupStatusUnknown'
            : kind,
    );
    this.focus('#signup-status');
  }

  private focus(selector: string) {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
