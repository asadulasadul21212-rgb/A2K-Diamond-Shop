import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { OrderFormModal } from '../components/OrderFormModal';
import { api, ApiError, type OrderDetail, type ShopCategoryId, type ShopData, type ShopProduct } from '../lib/api';
import { formatBdt, formatDate, formatDateTime, formatMoney, numberFormat } from '../lib/format';

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function isMembershipOrder(order: OrderDetail): boolean {
  if (order.packageCategory) return order.packageCategory !== 'diamonds';
  return order.packageId === 'weekly' || order.packageId === 'monthly';
}

function orderQuantityLine(order: OrderDetail): string | null {
  if (order.diamonds == null) return null;
  if (isMembershipOrder(order)) return `${numberFormat.format(order.diamonds)} bonus diamonds`;
  if (order.bonusDiamonds && order.bonusDiamonds > 0) {
    return `${numberFormat.format(order.diamonds)} diamonds (includes ${numberFormat.format(order.bonusDiamonds)} bonus)`;
  }
  return `${numberFormat.format(order.diamonds)} diamonds`;
}

export function ShopPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<ShopData | null>(null);
  const [orders, setOrders] = useState<OrderDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<ShopCategoryId>('all');
  const [selected, setSelected] = useState<ShopProduct | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [shop, orderList] = await Promise.all([api.shop(), api.orders()]);
      setData(shop);
      setOrders(orderList.orders);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login', { replace: true, state: { from: '/shop' } });
        return;
      }
      setError(err instanceof Error ? err.message : 'We could not load the Diamond Shop right now.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleProducts = useMemo(() => {
    if (!data) return [];
    if (category === 'all') return data.products;
    return data.products.filter((product) => product.category === category);
  }, [data, category]);

  const activeCategory = data?.categories.find((item) => item.id === category);

  const categoryCount = (id: ShopCategoryId): number => {
    if (!data) return 0;
    return id === 'all' ? data.products.length : data.products.filter((p) => p.category === id).length;
  };

  const closeModal = useCallback(() => setSelected(null), []);

  const onOrdered = useCallback((order: OrderDetail) => {
    setOrders((current) => [order, ...current.filter((item) => item.id !== order.id)]);
  }, []);

  return (
    <AppShell>
      <section className="shop-hero">
        <span className="home-kicker">A2K Diamond Shop</span>
        <h1 className="home-title">Diamond Shop</h1>
        <p className="home-sub">
          Choose a diamond package or membership. All prices are shown in Bangladeshi Taka (৳ BDT).
        </p>
      </section>

      {loading ? (
        <section className="shop-state" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Loading the Diamond Shop…</span>
        </section>
      ) : error ? (
        <section className="shop-state" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => void load()}>
            Try again
          </button>
        </section>
      ) : data ? (
        <>
          <p className="shop-notice" role="note">
            {data.manualFulfillmentNote}
          </p>

          <section className="home-section" aria-labelledby="shop-catalogue-title">
            <div className="section-head">
              <h2 id="shop-catalogue-title" className="section-title">
                Packages &amp; Memberships
              </h2>
            </div>

            <div className="shop-filters" role="group" aria-label="Package categories">
              {data.categories.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`filter-chip${category === item.id ? ' is-active' : ''}`}
                  aria-pressed={category === item.id}
                  aria-label={item.label}
                  onClick={() => setCategory(item.id)}
                >
                  <span>{item.label}</span>
                  <span className="filter-chip-count" aria-hidden="true">
                    {categoryCount(item.id)}
                  </span>
                </button>
              ))}
            </div>
            {activeCategory && <p className="shop-filter-blurb">{activeCategory.blurb}</p>}

            {visibleProducts.length === 0 ? (
              <div className="shop-empty">
                <p>No packages are available in this category right now.</p>
              </div>
            ) : (
              <div className="shop-grid">
                {visibleProducts.map((product) => {
                  const isMembership = product.kind === 'membership';
                  const quantityText = isMembership
                    ? `${numberFormat.format(product.diamonds)} bonus diamonds / ${product.period}`
                    : `${numberFormat.format(product.diamonds)} diamonds`;
                  return (
                    <article className="shop-card" key={product.id} data-category={product.category}>
                      <div className="shop-card-top">
                        <span className={`shop-card-kind${isMembership ? ' is-membership' : ''}`}>
                          {isMembership
                            ? product.period === 'week'
                              ? 'Weekly Membership'
                              : 'Monthly Membership'
                            : 'Diamond Package'}
                        </span>
                        {product.badge && <span className="package-badge">{product.badge}</span>}
                      </div>
                      <h3 className="package-name">{product.name}</h3>
                      <p className="shop-card-quantity">{quantityText}</p>
                      <p className="package-tagline">{product.tagline}</p>
                      {!isMembership && product.bonusDiamonds > 0 && (
                        <p className="shop-card-bonus">
                          Includes {numberFormat.format(product.bonusDiamonds)} bonus diamonds
                        </p>
                      )}
                      {product.perks && product.perks.length > 0 && (
                        <ul className="shop-perks">
                          {product.perks.map((perk) => (
                            <li key={perk}>{perk}</li>
                          ))}
                        </ul>
                      )}
                      <div className="shop-card-footer">
                        <div className="shop-price">
                          <span className="shop-price-value">{formatBdt(product.priceBdt)}</span>{' '}
                          <span className="shop-price-code">
                            BDT{product.period ? ` / ${product.period}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary shop-buy"
                          aria-label={`Buy Now — ${product.name}`}
                          onClick={() => setSelected(product)}
                        >
                          Buy Now
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="home-section" aria-labelledby="my-orders-title">
            <div className="section-head">
              <h2 id="my-orders-title" className="section-title">
                My Orders
              </h2>
              <span className="shop-orders-count">{orders.length} total</span>
            </div>
            <p className="shop-orders-note">Only you can see the orders placed on your account.</p>

            {orders.length === 0 ? (
              <div className="shop-empty">
                <p>No orders yet. Choose a package above and click Buy Now to place your first order.</p>
              </div>
            ) : (
              <ul className="shop-orders-list">
                {orders.map((order) => {
                  const quantityLine = orderQuantityLine(order);
                  const packageName = order.packageName ?? order.items[0]?.name ?? 'Order item';
                  return (
                    <li className="shop-order-card" key={order.id}>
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
                        <div>
                          <dt>Order date</dt>
                          <dd>{formatDate(order.createdAt)}</dd>
                        </div>
                      </dl>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : null}

      {selected && <OrderFormModal product={selected} onClose={closeModal} onOrdered={onOrdered} />}
    </AppShell>
  );
}
