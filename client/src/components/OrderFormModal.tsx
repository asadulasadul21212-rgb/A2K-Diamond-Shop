import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, type OrderDetail, type ShopProduct } from '../lib/api';
import { formatBdt, numberFormat } from '../lib/format';
import { validatePlayerUid } from '../lib/validation';

interface OrderFormModalProps {
  product: ShopProduct;
  onClose: () => void;
  onOrdered: (order: OrderDetail) => void;
}

function packageQuantityLabel(product: ShopProduct): string {
  if (product.kind === 'membership') {
    return `${numberFormat.format(product.diamonds)} bonus diamonds per ${product.period}`;
  }
  if (product.bonusDiamonds > 0) {
    return `${numberFormat.format(product.diamonds)} diamonds (includes ${numberFormat.format(product.bonusDiamonds)} bonus)`;
  }
  return `${numberFormat.format(product.diamonds)} diamonds`;
}

export function OrderFormModal({ product, onClose, onOrdered }: OrderFormModalProps) {
  const navigate = useNavigate();
  const [playerUid, setPlayerUid] = useState('');
  const [uidError, setUidError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{ order: OrderDetail; notice: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!created) inputRef.current?.focus();
  }, [created]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, submitting]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);

    // Validate the Free Fire Player UID before anything is sent to the server.
    const uidProblem = validatePlayerUid(playerUid);
    if (uidProblem) {
      setUidError(uidProblem);
      inputRef.current?.focus();
      return;
    }
    setUidError(null);

    setSubmitting(true);
    try {
      const result = await api.createOrder({ packageId: product.id, playerUid: playerUid.trim() });
      setCreated(result);
      onOrdered(result.order);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          navigate('/login', { replace: true, state: { from: '/shop' } });
          return;
        }
        if (err.fieldErrors?.playerUid) setUidError(err.fieldErrors.playerUid);
        else if (err.fieldErrors?.packageId) setFormError(err.fieldErrors.packageId);
        else setFormError(err.message);
      } else {
        setFormError('We could not submit your order. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="order-modal-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <div
        className="order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-modal-title"
      >
        <div className="order-modal-head">
          <div>
            <span className="home-kicker">{created ? 'Order saved' : 'Buy Now'}</span>
            <h2 id="order-modal-title" className="order-modal-title">
              {created ? 'Order request submitted' : `Order ${product.name}`}
            </h2>
          </div>
          <button
            type="button"
            className="order-modal-close"
            aria-label="Close order form"
            onClick={onClose}
            disabled={submitting}
          >
            ×
          </button>
        </div>

        {created ? (
          <div className="order-modal-body">
            <div className="order-success" role="status">
              <span className="order-success-icon" aria-hidden="true">✓</span>
              <div>
                <p className="order-success-title">Pending manual review</p>
                <p className="order-success-copy">
                  Your order <strong>{created.order.reference}</strong> has been saved to your account.
                </p>
              </div>
            </div>

            <dl className="order-details">
              <div>
                <dt>Package</dt>
                <dd>{created.order.packageName}</dd>
              </div>
              <div>
                <dt>Details</dt>
                <dd>{packageQuantityLabel(product)}</dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd>
                  {formatBdt(product.priceBdt)} BDT
                  {product.period ? ` / ${product.period}` : ''}
                </dd>
              </div>
              <div>
                <dt>Free Fire Player UID</dt>
                <dd>{created.order.playerUid}</dd>
              </div>
              <div>
                <dt>Payment</dt>
                <dd>Not charged — manual payment pending</dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>Manual delivery pending</dd>
              </div>
            </dl>

            <p className="order-manual-note">{created.notice}</p>

            <div className="order-modal-actions">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form className="order-modal-body" onSubmit={(event) => void onSubmit(event)} noValidate>
            <dl className="order-details order-package-details">
              <div>
                <dt>Package</dt>
                <dd>
                  {product.name}
                  {product.badge ? <span className="order-package-badge">{product.badge}</span> : null}
                </dd>
              </div>
              <div>
                <dt>Diamonds</dt>
                <dd>{packageQuantityLabel(product)}</dd>
              </div>
              <div>
                <dt>Price</dt>
                <dd className="order-price">
                  {formatBdt(product.priceBdt)} BDT
                  {product.period ? ` / ${product.period}` : ''}
                </dd>
              </div>
            </dl>

            <div className="order-field">
              <label htmlFor="order-player-uid" className="order-label">
                Free Fire Player UID <span aria-hidden="true">*</span>
              </label>
              <input
                ref={inputRef}
                id="order-player-uid"
                name="playerUid"
                className={`order-input${uidError ? ' has-error' : ''}`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={12}
                placeholder="e.g. 123456789"
                value={playerUid}
                onChange={(event) => {
                  setPlayerUid(event.target.value);
                  if (uidError) setUidError(null);
                }}
                aria-invalid={uidError ? 'true' : 'false'}
                aria-describedby={uidError ? 'order-player-uid-error' : 'order-player-uid-hint'}
                required
              />
              {uidError ? (
                <p id="order-player-uid-error" className="order-field-error" role="alert">
                  {uidError}
                </p>
              ) : (
                <p id="order-player-uid-hint" className="order-field-hint">
                  8 to 12 digits, numbers only. Find it in your Free Fire profile.
                </p>
              )}
            </div>

            {formError && (
              <p className="order-form-error" role="alert">
                {formError}
              </p>
            )}

            <p className="order-manual-note">
              Submitting saves an order request only. No online payment is taken and no diamonds or
              memberships are delivered automatically — the A2K team reviews and fulfils every order
              manually.
            </p>

            <div className="order-modal-actions">
              <button type="button" className="btn order-btn-ghost" onClick={onClose} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit order'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
