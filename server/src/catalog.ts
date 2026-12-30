/**
 * Static shop content shown on the customer Home Page. These are catalogue
 * descriptions only — they hold no customer balances or orders.
 */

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
  plan: 'weekly' | 'monthly';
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

export const DIAMOND_PACKAGES: DiamondPackage[] = [
  {
    id: 'spark',
    name: 'Spark',
    diamonds: 60,
    bonusDiamonds: 0,
    priceUsd: 4.99,
    tagline: 'A light sparkle to begin your collection.'
  },
  {
    id: 'brilliance',
    name: 'Brilliance',
    diamonds: 330,
    bonusDiamonds: 30,
    priceUsd: 19.99,
    tagline: 'A brilliant boost with bonus diamonds included.',
    badge: 'Most popular'
  },
  {
    id: 'radiance',
    name: 'Radiance',
    diamonds: 920,
    bonusDiamonds: 120,
    priceUsd: 49.99,
    tagline: 'Generous sparkle for collectors and gifts.'
  },
  {
    id: 'sovereign',
    name: 'Sovereign',
    diamonds: 2160,
    bonusDiamonds: 360,
    priceUsd: 99.99,
    tagline: 'Our fullest vault — the complete diamond experience.',
    badge: 'Best value'
  }
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    plan: 'weekly',
    name: 'Weekly Membership',
    priceUsd: 9.99,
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
