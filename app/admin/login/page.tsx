'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, EyeOff, LockKeyhole, UserRound, ArrowRight, ShieldCheck, AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';

const LOGIN_ERRORS: Record<string, string> = {
  missing_credentials: 'Enter your administrator email or username and password.',
  invalid_credentials: 'Invalid administrator credentials.',
  deactivated: 'This administrator account is deactivated.',
  server_error: 'Authentication failed. Please try again.',
};

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('error');
    if (code) setError(LOGIN_ERRORS[code] || 'Login failed. Please check your credentials.');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setShowPassword(false);
    setLoading(true);

    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      router.replace('/admin');
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-login-shell">
      <div className="admin-login-card">
        <div className="admin-login-head">
          <Link href="/" className="admin-login-logo" aria-label="Back to storefront">
            <Image
              src="/golden-leaf-logo.png"
              width={160}
              height={77}
              alt="Golden Leaf Tobacco & Vape"
              priority
            />
          </Link>
          <div className="admin-badge">
            <ShieldCheck size={14} />
            <span>SECURE ADMIN CONSOLE</span>
          </div>
          <h1>Management Portal</h1>
          <p>Sign in to manage products, inventory levels, and store operations.</p>
        </div>

        {error && (
          <div className="admin-login-alert" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form action="/api/admin/auth/login" method="POST" onSubmit={handleSubmit} className="admin-login-form">
          <div className="admin-form-group">
            <label htmlFor="admin-email">Administrator Email or Username</label>
            <div className="admin-input-wrap">
              <UserRound size={16} />
              <input
                id="admin-email"
                name="email"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@goldenleafnc.com or username"
                required
                autoComplete="username"
                disabled={loading}
              />
            </div>
          </div>

          <div className="admin-form-group">
            <label htmlFor="admin-password">Password</label>
            <div className="admin-input-wrap">
              <LockKeyhole size={16} />
              <input
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                style={{ minWidth: 0 }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                autoComplete="current-password"
                disabled={loading}
              />
              <button
                type="button"
                aria-controls="admin-password"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                disabled={loading}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setShowPassword((visible) => !visible)}
                style={{
                  display: 'grid',
                  placeItems: 'center',
                  flex: '0 0 40px',
                  height: '100%',
                  marginRight: -10,
                  padding: 0,
                  border: 0,
                  background: 'transparent',
                  cursor: 'pointer',
                }}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="admin-login-btn button button-dark full"
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 size={16} className="spin" />
                <span>Verifying credentials...</span>
              </>
            ) : (
              <>
                <span>Enter Admin Dashboard</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="admin-login-foot">
          <Link href="/" className="back-link">
            <ArrowLeft size={14} />
            <span>Return to public storefront</span>
          </Link>
          <div className="admin-notice">
            Authorized personnel only. Access is restricted to store administrators.
          </div>
        </div>
      </div>
    </main>
  );
}
