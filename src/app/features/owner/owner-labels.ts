const states: Record<string, string> = {
  draft: 'مسودة',
  pending_review: 'قيد المراجعة',
  published: 'منشور',
  rejected: 'مرفوض',
  expired: 'منتهي الصلاحية',
  suspended: 'معلّق',
  closed: 'مغلق',
  archived: 'مؤرشف',
  new: 'جديد',
  contacted: 'تم التواصل',
  pending: 'قيد الانتظار',
  approved: 'مقبول',
  cancelled: 'ملغى',
  verified: 'موثّق',
  revoked: 'أُلغي التوثيق',
  available: 'متاح',
  reserved: 'محجوز',
  sold: 'مباع',
  rented: 'مؤجّر',
  unavailable: 'غير متاح',
  sale: 'بيع',
  rent: 'إيجار',
  email: 'البريد الإلكتروني',
  private: 'خاص',
  approximate: 'تقريبي',
};

export function ownerLabel(value: string, language: string) {
  if (language === 'ar') return states[value] ?? value;
  return value.replaceAll('_', ' ').replace(/^./, (first) => first.toUpperCase());
}

export function contactDecisionLabel(
  value: import('./owner-api').ContactDecision,
  language: string,
) {
  return value === 'revoked' && language === 'ar' ? 'سُحبت الموافقة' : ownerLabel(value, language);
}
