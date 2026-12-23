export interface Envelope<T> {
  data: T;
}

export interface User {
  id: number;
  first_name: string | null;
  last_name: string | null;
  email: string;
  status: string;
  email_verified_at: string | null;
  authorization_roles: readonly string[];
}

export interface Listing {
  id: number;
  property_id: string;
  title: string;
  slug: string;
  price: string;
  currency_id: number;
}

export interface Country {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
}

export interface OrganizationContext {
  organization: { id: number; slug: string; name_ar: string; name_en: string; status: string };
  membership: {
    id: number;
    organization_id: number;
    user_id: number;
    membership_status: string;
    roles: readonly string[];
  };
}

export function requireSafeIds(...ids: number[]): void {
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    throw new Error('Unsupported numeric identifier');
  }
}
