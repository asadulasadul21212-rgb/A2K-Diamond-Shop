/**
 * Static shop content shown on the customer Home Page and the Diamond Shop.
 * These are catalogue descriptions only — they hold no customer balances or orders.
 */

export type ShopCategoryId = 'all' | 'diamonds' | 'weekly-membership' | 'monthly-membership';

export interface ShopCategory {
  id: ShopCategoryId;
  label: string;
  blurb: string;
}

export const SHOP_CURRENCY = 'BDT';
export const SHOP_CURRENCY_SYMBOL = '৳';

export const SHOP_CATEGORIES: ShopCategory[] = [
  { id: 'all', label: 'All Packages', blurb: 'Every diamond package and membership in one place.' },
  {
    id: 'diamonds',
    label: 'Diamond Packages',
    blurb: 'Free Fire diamond packages with bonus diamonds included.'
  },
  {
    id: 'weekly-membership',
    label: 'Weekly Membership',
    blurb: 'A flexible seven-day membership billed in Taka.'
  },
  {
    id: 'monthly-membership',
    label: 'Monthly Membership',
    blurb: 'The full month of bonuses, priority delivery and VIP access.'
  }
];

export interface DiamondPackage {
  id: string;
  name: string;
  diamonds: number;
  bonusDiamonds: number;
  priceUsd: number;
  /** Shop price in Bangladeshi Taka (whole taka), used by the Diamond Shop and orders. */
  priceBdt: number;
  category: 'diamonds';
  tagline: string;
  badge?: string;
}

export interface MembershipPlan {
  plan: 'weekly' | 'monthly';
  name: string;
  priceUsd: number;
  /** Shop price in Bangladeshi Taka (whole taka). */
  priceBdt: number;
  category: 'weekly-membership' | 'monthly-membership';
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

export const DIAMOND_PACKAGES: DiamondPackage[] = [
  {
    id: 'spark',
    name: 'Spark',
    diamonds: 60,
    bonusDiamonds: 0,
    priceUsd: 4.99,
    priceBdt: 85,
    category: 'diamonds',
    tagline: 'A light sparkle to begin your collection.'
  },
  {
    id: 'brilliance',
    name: 'Brilliance',
    diamonds: 330,
    bonusDiamonds: 30,
    priceUsd: 19.99,
    priceBdt: 450,
    category: 'diamonds',
    tagline: 'A brilliant boost with bonus diamonds included.',
    badge: 'Most popular'
  },
  {
    id: 'radiance',
    name: 'Radiance',
    diamonds: 920,
    bonusDiamonds: 120,
    priceUsd: 49.99,
    priceBdt: 1200,
    category: 'diamonds',
    tagline: 'Generous sparkle for collectors and gifts.'
  },
  {
    id: 'sovereign',
    name: 'Sovereign',
    diamonds: 2160,
    bonusDiamonds: 360,
    priceUsd: 99.99,
    priceBdt: 2650,
    category: 'diamonds',
    tagline: 'Our fullest vault — the complete diamond experience.',
    badge: 'Best value'
  }
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    plan: 'weekly',
    name: 'Weekly Membership',
    priceUsd: 9.99,
    priceBdt: 850,
    category: 'weekly-membership',
    period: 'week',
    tagline: 'A short taste of the maison.',
    highlight: 'Try it week by week',
    perks: [
      '50 bonus diamonds every week',
      'Free standard delivery on weekly orders',
      'Access to members-only weekly drops'
    ]
  },
  {
    plan: 'monthly',
    name: 'Monthly Membership',
    priceUsd: 29.99,
    priceBdt: 2450,
    category: 'monthly-membership',
    period: 'month',
    tagline: 'The best of A2K, all month long.',
    highlight: 'Save 25% compared with four weekly plans',
    perks: [
      '250 bonus diamonds every month',
      'Free priority delivery on every order',
      'Early access to new collections and VIP offers',
      'Dedicated support line'
    ]
  }
];

export const VIP_OFFERS: VipOffer[] = [
  {
    id: 'double-weekend',
    title: 'Double Diamond Weekends',
    description:
      'Monthly members earn 2× diamonds on every package purchase during the last weekend of each month.',
    tag: 'Members only'
  },
  {
    id: 'vault-preview',
    title: 'Private Vault Preview',
    description:
      'See limited-release certified stones before they are shown in the public catalogue.',
    tag: 'Invitation'
  },
  {
    id: 'concierge',
    title: 'Personal Diamond Concierge',
    description:
      'One-to-one guidance from our gemologists for bespoke pieces and larger orders.',
    tag: 'VIP service'
  },
  {
    id: 'birthday',
    title: 'Birthday Brilliance Gift',
    description:
      'A complimentary diamond gift and a 15% credit bonus during your birthday month.',
    tag: 'Always yours'
  }
];

// ---- Diamond Shop products (BDT-priced, sellable units) ----

export type ShopProductKind = 'diamonds' | 'membership';

export interface ShopProduct {
  id: string;
  kind: ShopProductKind;
  category: 'diamonds' | 'weekly-membership' | 'monthly-membership';
  name: string;
  /** Total diamonds for diamond packages (including bonus); weekly/monthly bonus amount for memberships. */
  diamonds: number;
  bonusDiamonds: number;
  priceBdt: number;
  period?: 'week' | 'month';
  tagline: string;
  badge?: string;
  highlight?: string;
  perks?: string[];
}

export const SHOP_PRODUCTS: ShopProduct[] = [
  ...DIAMOND_PACKAGES.map((pkg) => ({
    id: pkg.id,
    kind: 'diamonds' as const,
    category: pkg.category,
    name: pkg.name,
    diamonds: pkg.diamonds,
    bonusDiamonds: pkg.bonusDiamonds,
    priceBdt: pkg.priceBdt,
    tagline: pkg.tagline,
    badge: pkg.badge
  })),
  ...MEMBERSHIP_PLANS.map((plan) => ({
    id: plan.plan,
    kind: 'membership' as const,
    category: plan.category,
    name: plan.name,
    // Membership bonus diamonds granted during the period.
    diamonds: plan.plan === 'weekly' ? 50 : 250,
    bonusDiamonds: 0,
    priceBdt: plan.priceBdt,
    period: plan.period,
    tagline: plan.tagline,
    badge: plan.highlight,
    highlight: plan.highlight,
    perks: plan.perks
  }))
];

export function findShopProduct(id: string): ShopProduct | undefined {
  return SHOP_PRODUCTS.find((product) => product.id === id);
}

export const MANUAL_FULFILLMENT_NOTE =
  'Orders are reviewed and fulfilled manually by the A2K team. No online payment is taken and no diamonds or memberships are delivered automatically.';
