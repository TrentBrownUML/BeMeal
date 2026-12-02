import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { AuthScreen } from '@/components/AuthScreen';
import { AuthPitch } from '@/components/AuthPitch';
import { FormAlert } from '@/components/FormAlert';
import { Splash } from '@/components/Splash';
import { useAuth } from '@/features/auth/AuthProvider';
import { authErrorMessage } from '@/lib/auth';

export function LoginPage() {
  const { status, signIn, configured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'signed_in') return <Navigate to={from} replace />;
  if (status === 'loading') return <Splash label="Opening the table…" />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate(from, { replace: true });
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  if (!configured) {
    return (
      <AuthScreen
        eyebrow="Setup"
        title="The kitchen isn’t connected yet."
        description="Deploy the BeMeal stack, then generate the frontend environment file."
      >
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
          <p className="text-sm leading-relaxed text-muted-foreground">From the repo root, run:</p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-muted px-3 py-2.5 text-xs text-foreground">
            <code>npm run deploy{'\n'}npm run env:frontend</code>
          </pre>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Then restart the dev server so Vite picks up the new values.
          </p>
        </div>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      eyebrow="Welcome back"
      title="Pull up a chair."
      description="Sign in to see what’s on the table today."
      footer={
        <p className="pb-4 text-center text-sm text-muted-foreground">
          New here?{' '}
          <Link
            className="font-semibold text-primary underline-offset-4 hover:underline"
            to="/signup"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <form
        className="space-y-4 rounded-3xl border border-border/70 bg-card/90 p-4 shadow-soft backdrop-blur"
        onSubmit={onSubmit}
      >
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="you@example.com"
              className="pl-10"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              enterKeyHint="go"
              placeholder="Your password"
              className="pl-10 pr-12"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition active:scale-95"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {error ? <FormAlert>{error}</FormAlert> : null}

        <Button className="w-full" size="lg" type="submit" disabled={busy}>
          {busy ? (
            <>
              <Spinner />
              Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </Button>
      </form>
      <AuthPitch />
    </AuthScreen>
  );
}
