import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { FormField } from '../components/FormField';
import { useAuth } from '../context/AuthContext';
import { ApiError, type FieldErrors } from '../lib/api';
import {
  passwordStrength,
  validateConfirmPassword,
  validateEmail,
  validatePassword,
  validateUsername
} from '../lib/validation';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const strength = useMemo(() => passwordStrength(password), [password]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);

    const errors: FieldErrors = {};
    const u = validateUsername(username);
    const e = validateEmail(email);
    const p = validatePassword(password);
    const c = validateConfirmPassword(password, confirmPassword);
    if (u) errors.username = u;
    if (e) errors.email = e;
    if (p) errors.password = p;
    if (c) errors.confirmPassword = c;
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    try {
      await register({
        username: username.trim(),
        email: email.trim(),
        password,
        confirmPassword
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setFormError('Unable to create your account right now. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Join the house"
      title="Create your account"
      subtitle="A few details and you’re in — it takes less than a minute."
      footer={
        <p>
          Already a member? <Link to="/login" className="link-strong">Sign in instead</Link>
        </p>
      }
    >
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        <FormField
          label="Username"
          name="username"
          type="text"
          placeholder="diamondlover"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={fieldErrors.username}
          hint="3–24 characters: letters, numbers, or underscores."
          autoFocus
        />

        <FormField
          label="Email address"
          name="email"
          type="email"
          inputMode="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />

        <FormField
          label="Password"
          name="password"
          type="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          hint="Use at least 8 characters with letters and numbers."
          passwordToggle
        />

        {password.length > 0 && (
          <div className="strength" aria-live="polite">
            <div className="strength-bars" data-score={strength.score}>
              <span />
              <span />
              <span />
              <span />
            </div>
            <span className="strength-label">{strength.label}</span>
          </div>
        )}

        <FormField
          label="Confirm password"
          name="confirmPassword"
          type="password"
          placeholder="Repeat your password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          error={fieldErrors.confirmPassword}
          passwordToggle
        />

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>

        <p className="form-note">
          By creating an account you agree to our fair-use and privacy terms. Your password is
          hashed and never stored in plain text.
        </p>
      </form>
    </AuthLayout>
  );
}
