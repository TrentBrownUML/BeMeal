import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastTone = 'success' | 'error' | 'info';

export interface ToastInput {
  message: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastRecord extends ToastInput {
  id: number;
}

interface ToastContextValue {
  showToast: (toast: ToastInput | string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneStyles: Record<ToastTone, string> = {
  success: 'text-emerald-700',
  error: 'text-destructive',
  info: 'text-foreground',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastRecord | null>(null);
  const timer = useRef<number | null>(null);

  const showToast = useCallback((input: ToastInput | string) => {
    const next = typeof input === 'string' ? { message: input } : input;
    setToast({ ...next, id: Date.now() });

    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[60] mx-auto flex w-full max-w-[31rem] px-4"
      >
        {toast ? (
          <div
            key={toast.id}
            role="status"
            className="animate-toast-in pointer-events-auto flex w-full items-start gap-3 rounded-2xl border border-border/70 bg-card/95 p-3.5 shadow-lift backdrop-blur-xl"
          >
            <span
              className={cn(
                'mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-muted',
                toneStyles[toast.tone ?? 'info'],
              )}
            >
              {toast.tone === 'error' ? (
                <AlertCircle className="size-4" />
              ) : toast.tone === 'success' ? (
                <CheckCircle2 className="size-4" />
              ) : (
                <Info className="size-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug">{toast.message}</p>
              {toast.description ? (
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {toast.description}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>.');
  return context;
}
