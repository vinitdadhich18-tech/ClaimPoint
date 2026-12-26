import { useState } from 'react';
import { Tabs } from '../components/ui/Tabs';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';

export function AuthPage() {
  const [mode, setMode] = useState('login');

  return (
    <div className="mx-auto max-w-md space-y-6 rounded-[6px] border border-[var(--color-stone)] bg-[var(--color-paper)] p-6">
      <h1 className="text-2xl font-semibold">Campus Account</h1>
      <Tabs
        tabs={[
          { id: 'login', label: 'Sign In' },
          { id: 'register', label: 'Register' },
          { id: 'otp', label: 'Verify OTP' },
        ]}
        activeId={mode}
        onChange={setMode}
      />

      {mode === 'login' && (
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <Input id="login-email" type="email" label="College Email" placeholder="you@example.edu" required />
          <Input id="login-pass" type="password" label="Password" required />
          <Button type="submit" className="w-full" disabled>
            Sign In (Wired in Phase 3)
          </Button>
        </form>
      )}

      {mode === 'register' && (
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <Input id="reg-name" label="Full Name" required />
          <Input id="reg-email" type="email" label="College Email" placeholder="you@example.edu" required />
          <Input id="reg-pass" type="password" label="Password" required />
          <Button type="submit" className="w-full" disabled>
            Create Account (Wired in Phase 3)
          </Button>
        </form>
      )}

      {mode === 'otp' && (
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <Input id="otp-code" label="6-Digit Verification Code" placeholder="123456" required />
          <Button type="submit" className="w-full" disabled>
            Verify Email (Wired in Phase 3)
          </Button>
        </form>
      )}
    </div>
  );
}
