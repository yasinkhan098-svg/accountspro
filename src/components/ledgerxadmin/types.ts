export interface AllowedPlanScopes {
  all_plans: boolean;
  paid_only: boolean;
  free_trial: boolean;
  expired_plan: boolean;
  pending_plan: boolean;
}

export interface AdminPermissions {
  view_customers: boolean;
  view_license_keys: boolean;
  allow_customer_actions: boolean;
  edit_customers: boolean;
  manage_plans_keys: boolean;
  manage_complaints: boolean;
  manage_staff: boolean;
  delete_or_suspend: boolean;
  countryAccessMode: 'ALL' | 'SELECTED';
  allowedCountries: string[];
  allowedPlans: AllowedPlanScopes;
}

export interface AdminUserSession {
  userId: number;
  email: string;
  name: string;
  roleLabel: string;
  isSuperAdmin: boolean;
  permissions: AdminPermissions;
}

export interface CustomerRecord {
  id: number;
  name: string;
  organizationName: string;
  mobile: string;
  address: string;
  profession: string;
  email: string;
  plan: string;
  paymentStatus: string;
  subscriptionExpiry: string | null;
  syncExpiry: string | null;
  isExpired: boolean;
  daysLeft: number | null;
  licenseKey: string | null;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  country: string;
  currency: string;
  currencySymbol: string;
  companies: Array<{ id: number; name: string }>;
  devices: Array<{
    id: number;
    machineId: string;
    deviceName: string;
    activatedAt: string;
    lastSyncAt: string | null;
    isActive: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface CountrySummary {
  country: string;
  currencyCode: string;
  currencySymbol: string;
  total: number;
  paid: number;
  trial: number;
  expired: number;
  pending: number;
}

export interface SupportComplaintRecord {
  id: number;
  ticketNo: string;
  customerName: string;
  mobile: string;
  address: string;
  registeredUsername: string;
  complaintText: string;
  screenshots: Array<{ name: string; type: string; dataUrl: string }>;
  screenshotCount: number;
  country: string;
  emailSent: boolean;
  emailError: string | null;
  status: string;
  adminNotes: string;
  resolvedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffUserRecord {
  id: number;
  name: string;
  email: string;
  roleLabel: string;
  permissions: AdminPermissions;
  isActive: boolean;
  createdBy: string;
  lastLoginAt: string | null;
  createdAt: string;
}

const COUNTRY_FLAG_MAP: Record<string, string> = {
  India: '🇮🇳',
  USA: '🇺🇸',
  'United Kingdom': '🇬🇧',
  'United Arab Emirates': '🇦🇪',
  'Saudi Arabia': '🇸🇦',
  Germany: '🇩🇪',
  France: '🇫🇷',
  Italy: '🇮🇹',
  Spain: '🇪🇸',
  Netherlands: '🇳🇱',
  Switzerland: '🇨🇭',
  Sweden: '🇸🇪',
  Norway: '🇳🇴',
  Denmark: '🇩🇰',
  Austria: '🇦🇹',
  Belgium: '🇧🇪',
  Ireland: '🇮🇪',
  Portugal: '🇵🇹',
  Poland: '🇵🇱',
  Kuwait: '🇰🇼',
  Qatar: '🇶🇦',
  Bahrain: '🇧🇭',
  Oman: '🇴🇲',
  Canada: '🇨🇦',
  Australia: '🇦🇺',
  'New Zealand': '🇳🇿',
  Singapore: '🇸🇬',
  Malaysia: '🇲🇾',
  Japan: '🇯🇵',
  China: '🇨🇳',
  'South Korea': '🇰🇷',
  Bangladesh: '🇧🇩',
  Nepal: '🇳🇵',
  'Sri Lanka': '🇱🇰',
  Pakistan: '🇵🇰',
  Indonesia: '🇮🇩',
  Thailand: '🇹🇭',
  Philippines: '🇵🇭',
  Vietnam: '🇻🇳',
  'South Africa': '🇿🇦',
  Nigeria: '🇳🇬',
  Kenya: '🇰🇪',
  Egypt: '🇪🇬',
  Turkey: '🇹🇷',
  Brazil: '🇧🇷',
  Mexico: '🇲🇽',
};

export function getCountryFlag(country: string): string {
  return COUNTRY_FLAG_MAP[country] || '🌐';
}
