export interface Envelope<T> {
  data: T;
}

export interface User {
  account_category?:
    'seeker' | 'owner' | 'company' | 'employee' | 'developer' | 'website_admin' | null;
  account_state?: 'active' | 'inactive' | 'legacy_conflict';
  registration_intent?: 'seeker' | 'owner' | 'company' | null;
  available_workspaces?: readonly (
    | 'seeker_workspace'
    | 'owner_workspace'
    | 'organization_workspace'
    | 'company_onboarding'
    | 'employee_workspace'
  )[];
  organization_application?: {
    id: number;
    status: 'pending' | 'rejected' | 'active' | 'suspended';
    rejection_reason: string | null;
  } | null;
  organization_memberships?: readonly {
    id: number;
    organization_id: number;
    roles: readonly OrganizationRole[];
  }[];
  account_capabilities?: {
    manage_profile: boolean;
    submit_organization_application: boolean;
    view_organization_applications: boolean;
    manage_notifications: boolean;
  };
  id: number;
  first_name: string | null;
  last_name: string | null;
  email: string;
  phone?: string | null;
  status: string;
  email_verified_at: string | null;
  authorization_roles: readonly string[];
  marketplace_capabilities?: readonly MarketplaceCapability[];
  profile?: UserProfile | null;
}

export interface UserProfile {
  country_id: number | null;
  residence_location_id: string | null;
  preferred_currency_id: number | null;
  preferred_language: 'ar' | 'en' | null;
  preferred_contact_method: 'email' | 'phone' | 'whatsapp' | null;
  whatsapp_number: string | null;
  bio: string | null;
}

export type ProfileUpdate = Partial<
  Omit<UserProfile, 'bio'> & { first_name: string; last_name: string }
>;

export type MarketplaceRole = 'property_seeker' | 'property_owner';
export type MarketplaceCapability =
  | 'seeker_workspace'
  | 'owner_workspace'
  | 'organization_workspace'
  | 'employee_workspace'
  | 'listing_favorites'
  | 'contact_requests';
export type OrganizationRole = 'company_admin' | 'company_employee' | 'developer';

export interface OrganizationSummary {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  status: string;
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
  organization: OrganizationSummary;
  membership: {
    id: number;
    organization_id: number;
    user_id: number;
    membership_status: string;
    roles: readonly string[];
  };
}

export interface EmployeeInvitation {
  email: string;
  organization: { id: number; name_ar: string; name_en: string | null };
  expires_at: string;
  status: 'pending';
}

export function requireSafeIds(...ids: number[]): void {
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    throw new Error('Unsupported numeric identifier');
  }
}
