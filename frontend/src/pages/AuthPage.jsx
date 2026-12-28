import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { Tabs } from '../components/ui/Tabs';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Toast } from '../components/ui/Toast';
import { apiRequest } from '../services/api';

export function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState(null);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    setToast(null);
    try {
      await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      navigate('/dashboard');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (!email) {
      setToast({ type: 'error', message: 'Please enter your college email first.' });
      return;
    }
    setResending(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setToast({ type: 'info', message: res.data.message });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setResending(false);
    }
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setToast({ type: 'info', message: res.data.message });
      setMode('reset');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, newPassword }),
      });
      setToast({ type: 'info', message: res.data.message });
      setNewPassword('');
      setCode('');
      setMode('login');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    setAuthError('');
    setToast(null);
    try {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      });
      setToast({ type: 'info', message: res.data.message });
      setMode('otp');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (!email) {
      setToast({ type: 'error', message: 'Please enter your college email first.' });
      return;
    }
    setResending(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setToast({ type: 'info', message: res.data.message });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setResending(false);
    }
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setToast({ type: 'info', message: res.data.message });
      setMode('reset');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, newPassword }),
      });
      setToast({ type: 'info', message: res.data.message });
      setNewPassword('');
      setCode('');
      setMode('login');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email, code }),
      });
      setToast({ type: 'info', message: res.data.message });
      setMode('login');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (!email) {
      setToast({ type: 'error', message: 'Please enter your college email first.' });
      return;
    }
    setResending(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setToast({ type: 'info', message: res.data.message });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setResending(false);
    }
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setToast({ type: 'info', message: res.data.message });
      setMode('reset');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, newPassword }),
      });
      setToast({ type: 'info', message: res.data.message });
      setNewPassword('');
      setCode('');
      setMode('login');
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="space-y-6 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-6">
        <h1 className="text-2xl font-semibold">Campus Account</h1>
        <Tabs
          tabs={[
            { id: 'login', label: 'Sign In' },
            { id: 'register', label: 'Register' },
            { id: 'otp', label: 'Verify OTP' },
            { id: 'forgot', label: 'Reset Password' },
          ]}
          activeId={mode}
          onChange={(nextMode) => {
            setAuthError('');
            setMode(nextMode);
          }}
        />

      {mode === 'login' && (
        <form className="space-y-4" onSubmit={handleLogin}>
          <Input
            id="login-email"
            type="email"
            label="College Email"
            value={email}
            onChange={(e) => {
              setAuthError('');
              setEmail(e.target.value);
            }}
            required
          />
          <Input
            id="login-pass"
            type="password"
            label="Password"
            value={password}
            onChange={(e) => {
              setAuthError('');
              setPassword(e.target.value);
            }}
            required
          />
          <Button type="submit" className="w-full" loading={loading}>
            Sign In
          </Button>
          <button
            type="button"
            onClick={() => {
              setAuthError('');
              setMode('forgot');
            }}
            className="w-full text-center text-xs font-medium text-[var(--color-forest)] hover:underline"
          >
            Forgot password?
          </button>
        </form>
      )}

      {mode === 'register' && (
        <form className="space-y-4" onSubmit={handleRegister}>
          <Input
            id="reg-name"
            label="Full Name"
            value={name}
            onChange={(e) => {
              setAuthError('');
              setName(e.target.value);
            }}
            required
          />
          <Input
            id="reg-email"
            type="email"
            label="College Email"
            value={email}
            onChange={(e) => {
              setAuthError('');
              setEmail(e.target.value);
            }}
            required
          />
          <Input
            id="reg-pass"
            type="password"
            label="Password (min 10 chars)"
            value={password}
            onChange={(e) => {
              setAuthError('');
              setPassword(e.target.value);
            }}
            minLength={10}
            required
          />
          <Button type="submit" className="w-full" loading={loading}>
            Create Account
          </Button>
        </form>
      )}

      {mode === 'otp' && (
        <form className="space-y-4" onSubmit={handleVerifyOtp}>
          <Input id="otp-email" type="email" label="College Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input id="otp-code" label="6-Digit Verification Code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} required />
          <Button type="submit" className="w-full" loading={loading}>
            Verify Email
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            loading={resending}
            disabled={loading || resending}
            onClick={handleResendOtp}
          >
            Resend Verification Code
          </Button>
        </form>
      )}

      {mode === 'forgot' && (
        <form className="space-y-4" onSubmit={handleForgotPassword}>
          <Input id="forgot-email" type="email" label="College Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Button type="submit" className="w-full" loading={loading}>
            Send Reset Code
          </Button>
        </form>
      )}

      {mode === 'reset' && (
        <form className="space-y-4" onSubmit={handleResetPassword}>
          <Input id="reset-email" type="email" label="College Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input id="reset-code" label="6-Digit Reset Code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={6} required />
          <Input id="reset-pass" type="password" label="New Password (min 10 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={10} required />
          <Button type="submit" className="w-full" loading={loading}>
            Update Password
          </Button>
        </form>
      )}

      </div>

      {(mode === 'login' || mode === 'register') && authError && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-center justify-center gap-2 rounded-[6px] border border-[var(--color-danger)]/40 bg-[#F9E6E6] px-4 py-3 text-center text-sm font-medium text-[var(--color-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{authError}</span>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
