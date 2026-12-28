import { AbstractControl, ValidationErrors } from '@angular/forms';

export const passwordRequirements = [
  { key: 'passwordLength', test: (value: string) => Array.from(value).length >= 8 },
  { key: 'passwordUppercase', test: (value: string) => /[A-Z]/.test(value) },
  { key: 'passwordLowercase', test: (value: string) => /[a-z]/.test(value) },
  { key: 'passwordDigit', test: (value: string) => /[0-9]/.test(value) },
  { key: 'passwordSpecial', test: (value: string) => /[^A-Za-z0-9\s]/u.test(value) },
] as const;

export function passwordPolicy(control: AbstractControl<string>): ValidationErrors | null {
  return passwordRequirements.every(({ test }) => test(control.value))
    ? null
    : { passwordPolicy: true };
}
