import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useToast, type ToastVariant } from '../../context/ToastContext';

const VARIANT_STYLES: Record<
  ToastVariant,
  { border: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    border: 'border-emerald-500/40 bg-slate-900/95',
    iconColor: 'text-emerald-400',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-rose-500/40 bg-slate-900/95',
    iconColor: 'text-rose-400',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-amber-500/40 bg-slate-900/95',
    iconColor: 'text-amber-400',
    Icon: TriangleAlert,
  },
  info: {
    border: 'border-indigo-500/40 bg-slate-900/95',
    iconColor: 'text-indigo-400',
    Icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[60] flex w-full max-w-sm flex-col gap-2.5">
      {toasts.map((toast) => {
        const { border, iconColor, Icon } = VARIANT_STYLES[toast.variant];
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-2xl backdrop-blur-md ${border}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-100">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
