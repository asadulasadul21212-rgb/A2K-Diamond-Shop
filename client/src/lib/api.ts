export interface User {
  id: string;
  username: string;
  email: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

export interface WalletSummary {
  balanceCents: number;
  currency: string;
}

export type MembershipPlanId = 'weekly' | 'monthly';

export interface MembershipStatus {
  active: boolean;
  plan: MembershipPlanId | null;
  status: 'active' | 'cancelled' | 'expired' | null;
  startedAt: string | null;
  renewsAt: string | null;
}

export interface AccountOverview {
  user: User;
  memberSince: string;
  wallet: WalletSummary;
  membership: MembershipStatus;
  stats: { orders: number; wishlist: number; loyaltyPoints: number };
}

export interface DiamondPackage {
  id: string;
  name: string;
  diamonds: number;
  bonusDiamonds: number;
  priceUsd: number;
  tagline: string;
  badge?: string;
}

export interface MembershipPlan {
  plan: MembershipPlanId;
  name: string;
  priceUsd: number;
  period: 'week' | 'month';
  tagline: string;
  perks: string[];
  highlight?: string;
}

export interface VipOffer {
  id: string;
  title: string;
  description: string;
  tag: string;
}

export interface OrderSummary {
  id: string;
  reference: string;
  createdAt: string;
  status: string;
  currency: string;
  totalCents: number;
  itemCount: number;
}

export interface HomeData {
  user: User;
  wallet: WalletSummary;
  membership: MembershipStatus;
  diamondPackages: DiamondPackage[];
  memberships: MembershipPlan[];
  vipOffers: VipOffer[];
  recentOrders: OrderSummary[];
}

export type ShopCategoryId = 'all' | 'diamonds' | 'weekly-membership' | 'monthly-membership';

export interface ShopCategory {
  id: ShopCategoryId;
  label: string;
  blurb: string;
}

export interface ShopProduct {
  id: string;
  kind: 'diamonds' | 'membership';
  category: 'diamonds' | 'weekly-membership' | 'monthly-membership';
  name: string;
  diamonds: number;
  bonusDiamonds: number;
  priceBdt: number;
  period?: 'week' | 'month';
  tagline: string;
  badge?: string;
  highlight?: string;
  perks?: string[];
}

export interface ShopData {
  currency: string;
  currencySymbol: string;
  manualFulfillmentNote: string;
  categories: ShopCategory[];
  products: ShopProduct[];
}

export interface OrderItem {
  name: string;
  quantity: number;
  unitPriceCents: number;
}

export interface OrderDetail {
  id: string;
  reference: string;
  createdAt: string;
  status: string;
  currency: string;
  totalCents: number;
  playerUid: string | null;
  packageId: string | null;
  packageName: string | null;
  packageCategory: string | null;
  diamonds: number | null;
  bonusDiamonds: number | null;
  paymentStatus: 'pending' | 'paid';
  deliveryStatus: 'pending' | 'delivered';
  items: OrderItem[];
}

export interface AdminOrder extends OrderDetail {
  customer: { id: string; username: string; email: string };
}

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  fieldErrors?: FieldErrors;

  constructor(message: string, status: number, fieldErrors?: FieldErrors) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {})
    }
  });

  const contentType = response.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const message = data?.error ?? 'Something went wrong. Please try again.';
    throw new ApiError(message, response.status, data?.fieldErrors);
  }

  return data as T;
}

export const api = {
  register(payload: { username: string; email: string; password: string; confirmPassword: string }) {
    return request<{ user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  login(payload: { identifier: string; password: string; remember?: boolean }) {
    return request<{ user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  logout() {
    return request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
  },
  me() {
    return request<{ user: User }>('/auth/me');
  },
  overview() {
    return request<AccountOverview>('/account/overview');
  },
  home() {
    return request<HomeData>('/home');
  },
  shop() {
    return request<ShopData>('/shop');
  },
  orders() {
    return request<{ orders: OrderDetail[]; count: number }>('/orders');
  },
  createOrder(payload: { packageId: string; playerUid: string }) {
    return request<{ order: OrderDetail; notice: string }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  adminOrders() {
    return request<{ orders: AdminOrder[]; count: number }>('/admin/orders');
  }
};
