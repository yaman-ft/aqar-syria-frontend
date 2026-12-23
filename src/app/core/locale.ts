import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

const en = {
  brand: 'Aqar Syria',
  listings: 'Listings',
  login: 'Sign in',
  dashboard: 'My account',
  navigation: 'Main navigation',
  homeTitle: 'Find your next home in Syria',
  homeText: 'Browse properties for sale and rent.',
  browse: 'Browse listings',
  email: 'Email',
  password: 'Password',
  logout: 'Sign out',
  loading: 'Loading…',
  empty: 'No listings are available.',
  retry: 'Try again',
  organization: 'Active organization',
  verify: 'Verify your email to use protected marketplace features.',
  network: 'Could not reach the server.',
  guest: 'Please sign in again.',
  forbidden: 'Your account does not have access.',
  expired: 'Your session expired. Please try again.',
  invalid: 'Check the information you entered.',
  limited: 'Too many requests. Try again shortly.',
  unavailable: 'The service is temporarily unavailable.',
};

type Messages = typeof en;
const ar: Messages = {
  brand: 'عقار سوريا',
  listings: 'العقارات',
  login: 'تسجيل الدخول',
  dashboard: 'حسابي',
  navigation: 'التنقل الرئيسي',
  homeTitle: 'اعثر على منزلك القادم في سوريا',
  homeText: 'تصفّح العقارات المعروضة للبيع والإيجار.',
  browse: 'تصفّح العقارات',
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  logout: 'تسجيل الخروج',
  loading: 'جارٍ التحميل…',
  empty: 'لا توجد عقارات متاحة.',
  retry: 'أعد المحاولة',
  organization: 'المنظمة النشطة',
  verify: 'أكّد بريدك الإلكتروني لاستخدام ميزات السوق المحمية.',
  network: 'تعذّر الاتصال بالخادم.',
  guest: 'يرجى تسجيل الدخول مجددًا.',
  forbidden: 'لا يملك حسابك صلاحية الوصول.',
  expired: 'انتهت صلاحية الجلسة. أعد المحاولة.',
  invalid: 'تحقّق من البيانات التي أدخلتها.',
  limited: 'طلبات كثيرة. أعد المحاولة بعد قليل.',
  unavailable: 'الخدمة غير متاحة مؤقتًا.',
};

@Injectable({ providedIn: 'root' })
export class Locale {
  private readonly document = inject(DOCUMENT);
  private readonly language = signal<'ar' | 'en'>('ar');
  readonly current = this.language.asReadonly();

  t(key: keyof Messages): string {
    return (this.current() === 'ar' ? ar : en)[key];
  }

  toggle() {
    const next = this.current() === 'ar' ? 'en' : 'ar';
    this.language.set(next);
    this.document.documentElement.lang = next;
    this.document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  }
}
