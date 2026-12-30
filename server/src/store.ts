import fs from 'node:fs';
import path from 'node:path';

export interface StoredOrderItem {
  name: string;
  quantity: number;
  unitPriceCents: number;
}

export type OrderStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

/** Real order record; created only by actual purchases in later steps. */
export interface StoredOrder {
  id: string;
  reference: string;
  createdAt: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  items: StoredOrderItem[];
}

export interface StoredMembership {
  plan: 'weekly' | 'monthly';
  status: 'active' | 'cancelled' | 'expired';
  startedAt: string;
  renewsAt: string | null;
}

export interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  email: string;
  emailLower: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  createdAt: string;
  /** Real wallet balance in minor units (cents). Legacy records without it mean 0. */
  walletBalanceCents?: number;
  membership?: StoredMembership | null;
  orders?: StoredOrder[];
}

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

export function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

// ---- Real account values, read without mutating legacy records ----

/** Wallet balance in cents; accounts created in Step 1 have no field and are genuinely 0. */
export function walletBalanceCentsOf(user: StoredUser): number {
  const value = user.walletBalanceCents;
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.trunc(value);
}

/** Orders actually stored on the account (never synthesized). */
export function ordersOf(user: StoredUser): StoredOrder[] {
  if (!Array.isArray(user.orders)) return [];
  return user.orders.filter(
    (order): order is StoredOrder =>
      Boolean(order) &&
      typeof order === 'object' &&
      typeof order.id === 'string' &&
      typeof order.reference === 'string' &&
      typeof order.createdAt === 'string' &&
      typeof order.status === 'string'
  );
}

/** Stored membership, or null when the account has none. */
export function membershipOf(user: StoredUser): StoredMembership | null {
  const membership = user.membership;
  if (!membership || typeof membership !== 'object') return null;
  if (membership.plan !== 'weekly' && membership.plan !== 'monthly') return null;
  if (membership.status !== 'active' && membership.status !== 'cancelled' && membership.status !== 'expired') {
    return null;
  }
  return membership;
}

interface StoreShape {
  users: StoredUser[];
}

/**
 * Small JSON-file backed user store. No native dependencies, works on any
 * Node runtime (including Alpine). Writes are atomic (tmp file + rename) and
 * serialized through a promise chain.
 *
 * NOTE: on the Free hosting plan the filesystem is ephemeral, so accounts
 * created there survive restarts but not a redeploy; swap this module for a
 * database (e.g. Supabase/Postgres) when accounts must persist forever.
 */
export class UserStore {
  private readonly filePath: string;
  private users: StoredUser[] = [];
  private writeChain: Promise<void> = Promise.resolve();

  constructor(dataDir?: string) {
    const dir = dataDir || process.env.A2K_DATA_DIR || path.join(process.cwd(), 'data');
    this.filePath = path.join(dir, 'users.json');
    fs.mkdirSync(dir, { recursive: true });
    this.load();
  }

  private load(): void {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as StoreShape;
      this.users = Array.isArray(parsed.users) ? parsed.users : [];
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        console.warn('[store] Could not read users file, starting empty:', (err as Error).message);
      }
      this.users = [];
    }
  }

  private persist(): Promise<void> {
    const snapshot = JSON.stringify({ users: this.users }, null, 2);
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    this.writeChain = this.writeChain
      .catch(() => undefined)
      .then(async () => {
        await fs.promises.writeFile(tmpPath, snapshot, { encoding: 'utf8', mode: 0o600 });
        await fs.promises.rename(tmpPath, this.filePath);
      });
    return this.writeChain;
  }

  findByEmail(email: string): StoredUser | undefined {
    const needle = email.trim().toLowerCase();
    return this.users.find((u) => u.emailLower === needle);
  }

  findByUsername(username: string): StoredUser | undefined {
    const needle = username.trim().toLowerCase();
    return this.users.find((u) => u.usernameLower === needle);
  }

  findByLogin(identifier: string): StoredUser | undefined {
    const needle = identifier.trim().toLowerCase();
    return this.users.find((u) => u.emailLower === needle || u.usernameLower === needle);
  }

  findById(id: string): StoredUser | undefined {
    return this.users.find((u) => u.id === id);
  }

  async create(user: StoredUser): Promise<StoredUser> {
    this.users.push(user);
    await this.persist();
    return user;
  }

  count(): number {
    return this.users.length;
  }

  /** Used by tests to reset state between cases. */
  async clear(): Promise<void> {
    this.users = [];
    await this.persist();
  }

  get file(): string {
    return this.filePath;
  }
}
