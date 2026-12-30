import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, type AdminOrder } from '../lib/api';
import { formatDateTime, formatMoney, numberFormat } from '../lib/format';

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function isMembershipOrder(order: AdminOrder): boolean {
  if (order.packageCategory) return order.packageCategory !== 'diamonds';
  return order.packageId === 'weekly' || order.packageId === 'monthly';
}

function orderQuantityLine(order: AdminOrder): string | null {
  if (order.diamonds == null) return null;
  if (isMembershipOrder(order)) return `${numberFormat.format(order.diamonds)} bonus diamonds`;
  if (order.bonusDiamonds && order.bonusDiamonds > 0) {
    return `${numberFormat.format(order.diamonds)} diamonds (includes ${numberFormat.format(order.bonusDiamonds)} bonus)`;
  }
  return `${numberFormat.format(order.diamonds)} diamonds`;
}

export function AdminOrdersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.adminOrders();
      setOrders(result.orders);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login', { replace: true, state: { from: '/admin/orders' } });
        return;
      }
      setError(err instanceof Error ? err.message : 'We could not load customer orders right now.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    void load();
  }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <AppShell>
        <section className="shop-state" role="alert">
          <span className="home-kicker">Admin</span>
          <h1 className="home-title">Administrator access required</h1>
          <p>Your account does not have permission to view all customer orders.</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/shop')}>
            Back to Shop
          </button>
        </section>
      </AppShell>
    );
  }

  const pendingPayment = orders.filter((order) => order.paymentStatus !== 'paid').length;
  const pendingDelivery = orders.filter((order) => order.deliveryStatus !== 'delivered').length;

  return (
    <AppShell>
      <section className="shop-hero">
        <span className="home-kicker">Admin</span>
        <h1 className="home-title">All Customer Orders</h1>
        <p className="home-sub">
          Every order placed by A2K customers. Orders are fulfilled manually — no automatic delivery.
        </p>
      </section>

      {loading ? (
        <section className="shop-state" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Loading customer orders…</span>
        </section>
      ) : error ? (
        <section className="shop-state" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => void load()}>
            Try again
          </button>
        </section>
      ) : (
        <>
          <div className="admin-stats">
            <div className="admin-stat">
              <span className="admin-stat-label">Total orders</span>
              <strong className="admin-stat-value">{orders.length}</strong>
            </div>
            <div className="admin-stat">
              <span className="admin-stat-label">Payment pending</span>
              <strong className="admin-stat-value">{pendingPayment}</strong>
            </div>
            <div className="admin-stat">
              <span className="admin-stat-label">Delivery pending</span>
              <strong className="admin-stat-value">{pendingDelivery}</strong>
            </div>
          </div>

          {orders.length === 0 ? (
            <div className="shop-empty">
              <p>No customer orders have been placed yet.</p>
            </div>
          ) : (
            <ul className="shop-orders-list">
              {orders.map((order) => {
                const quantityLine = orderQuantityLine(order);
                const packageName = order.packageName ?? order.items[0]?.name ?? 'Order item';
                return (
                  <li className="shop-order-card admin-order-card" key={`${order.customer.id}-${order.id}`}>
                    <div className="shop-order-head">
                      <div>
                        <span className="shop-order-ref">{order.reference}</span>
                        <span className="shop-order-date">{formatDateTime(order.createdAt)}</span>
                      </div>
                      <div className="shop-order-badges">
                        <span className={`order-status-pill status-${order.status}`}>
                          {capitalize(order.status)}
                        </span>
                      </div>
                    </div>
                    <div className="admin-customer">
                      <span className="admin-customer-label">Customer</span>
                      <span className="admin-customer-name">{order.customer.username}</span>
                      <span className="admin-customer-email">{order.customer.email}</span>
                    </div>
                    <dl className="order-details">
                      <div>
                        <dt>Package</dt>
                        <dd>{packageName}</dd>
                      </div>
                      {quantityLine && (
                        <div>
                          <dt>{isMembershipOrder(order) ? 'Bonus diamonds' : 'Diamonds'}</dt>
                          <dd>{quantityLine}</dd>
                        </div>
                      )}
                      <div>
                        <dt>Free Fire Player UID</dt>
                        <dd>{order.playerUid ?? '—'}</dd>
                      </div>
                      <div>
                        <dt>Price</dt>
                        <dd>{formatMoney(order.totalCents, order.currency)}</dd>
                      </div>
                      <div>
                        <dt>Payment</dt>
                        <dd>{order.paymentStatus === 'paid' ? 'Paid' : 'Manual payment pending'}</dd>
                      </div>
                      <div>
                        <dt>Delivery</dt>
                        <dd>{order.deliveryStatus === 'delivered' ? 'Delivered' : 'Manual delivery pending'}</dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </AppShell>
  );
}
