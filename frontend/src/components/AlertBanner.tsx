import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import React from 'react';

interface AlertBannerProps {
  variant?: 'error' | 'success' | 'info';
  message: string;
  onDismiss?: () => void;
}

const variantStyles: Record<NonNullable<AlertBannerProps['variant']>, string> = {
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  info: 'border-indigo-200 bg-indigo-50 text-indigo-800',
};

const variantIcons: Record<NonNullable<AlertBannerProps['variant']>, React.ReactNode> = {
  error: <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />,
  success: <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />,
  info: <Info className="h-5 w-5 shrink-0 text-indigo-600" />,
};

export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'error',
  message,
  onDismiss,
}) => {
  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${variantStyles[variant]}`}
    >
      <div className="flex items-start gap-2.5">
        {variantIcons[variant]}
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="rounded-lg p-0.5 opacity-70 transition hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
