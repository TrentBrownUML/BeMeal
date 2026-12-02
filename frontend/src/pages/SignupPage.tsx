import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ChevronLeft, Eye, EyeOff, KeyRound, LockKeyhole, Mail } from 'lucide-react';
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
import { cn } from '@/lib/utils';

type Step = 'details' | 'confirm';

export function SignupPage() {
  const { status, signUp, confirmSignUp, signIn } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<Step>('details');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === 'signed_in') return <Navigate to="/" replace />;
  if (status === 'loading') return <Splash label="Opening the table…" />;

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { needsConfirmation } = await signUp(email.trim(), password);
      if (needsConfirmation) {
        setStep('confirm');
      } else {
        await signIn(email.trim(), password);
        navigate('/', { replace: true });
      }
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await confirmSignUp(email.trim(), code.trim());
      await signIn(email.trim(), password);
      navigate('/', { replace: true });
    } catch (cause) {
      setError(authErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      eyebrow={step === 'details' ? 'Join the table' : 'One last step'}
      title={step === 'details' ? 'Your seat is open.' : 'Check your inbox.'}
      description={
        step === 'details'
          ? 'One photo a day. Everyone eats together.'
          : `We sent a confirmation code to ${email}. Enter it below to finish.`
      }
      footer={
        step === 'details' ? (
          <p className="pb-4 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link
              className="font-semibold text-primary underline-offset-4 hover:underline"
              to="/login"
            >
              Sign in
            </Link>
          </p>
        ) : (
          <p className="pb-4 text-center text-xs text-muted-foreground">
            Didn’t get the email? Check spam, then try again.
          </p>
        )
      }
    >
      <div className="mb-4 flex items-center gap-1.5">
        <span className="h-1 flex-1 rounded-full bg-primary" />
        <span
          className={cn(
            'h-1 flex-1 rounded-full transition-colors',
            step === 'confirm' ? 'bg-primary' : 'bg-border',
          )}
        />
      </div>

      {step === 'details' ? (
        <form
          className="animate-fade-up space-y-4 rounded-3xl border border-border/70 bg-card/90 p-4 shadow-soft backdrop-blur"
          onSubmit={onCreate}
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
                autoComplete="new-password"
                enterKeyHint="go"
                placeholder="Create a password"
                className="pl-10 pr-12"
                minLength={8}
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
            <p className="text-xs leading-relaxed text-muted-foreground">
              8+ characters, including a lowercase letter and a number.
            </p>
          </div>

          {error ? <FormAlert>{error}</FormAlert> : null}

          <Button className="w-full" size="lg" type="submit" disabled={busy}>
            {busy ? (
              <>
                <Spinner />
                Creating your seat…
              </>
            ) : (
              'Create account'
            )}
          </Button>
        </form>
      ) : (
        <form
          className="animate-fade-up space-y-4 rounded-3xl border border-border/70 bg-card/90 p-4 shadow-soft backdrop-blur"
          onSubmit={onConfirm}
        >
          <div className="space-y-2">
            <Label htmlFor="code">Confirmation code</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                enterKeyHint="go"
                placeholder="000000"
                className="pl-10 text-center text-lg font-semibold tracking-[0.35em]"
                required
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </div>
          </div>

          {error ? <FormAlert>{error}</FormAlert> : null}

          <Button className="w-full" size="lg" type="submit" disabled={busy}>
            {busy ? (
              <>
                <Spinner />
                Verifying…
              </>
            ) : (
              'Verify and sign in'
            )}
          </Button>

          <button
            type="button"
            onClick={() => {
              setStep('details');
              setCode('');
              setError(null);
            }}
            className="mx-auto flex items-center gap-1 text-xs font-semibold text-muted-foreground transition active:scale-95"
          >
            <ChevronLeft className="size-3.5" />
            Use a different email
          </button>
        </form>
      )}
      <AuthPitch />
    </AuthScreen>
  );
}
