import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';

export type DialogVariant = 'accent' | 'warning' | 'danger';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: DialogVariant;
}

export interface AlertOptions {
  title: string;
  message: string;
  okText?: string;
  variant?: DialogVariant;
}

interface DialogState {
  mode: 'confirm' | 'alert';
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  variant: DialogVariant;
  resolve: (value: boolean) => void;
}

interface DialogContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  alert: (options: AlertOptions) => Promise<void>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      setDialog({
        mode: 'confirm',
        title: options.title,
        message: options.message,
        confirmText: options.confirmText || 'Confirm',
        cancelText: options.cancelText || 'Cancel',
        variant: options.variant || 'accent',
        resolve,
      });
    });
  }, []);

  const alert = useCallback((options: AlertOptions): Promise<void> => {
    return new Promise((resolve) => {
      setDialog({
        mode: 'alert',
        title: options.title,
        message: options.message,
        confirmText: options.okText || 'OK',
        cancelText: '',
        variant: options.variant || 'warning',
        resolve: () => resolve(),
      });
    });
  }, []);

  const handleClose = useCallback(
    (result: boolean) => {
      if (!dialog) return;
      dialog.resolve(result);
      setDialog(null);
    },
    [dialog]
  );

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, handleClose]);

  const variantStyles: Record<
    DialogVariant,
    { iconBg: string; button: string; icon: React.ReactNode }
  > = {
    accent: {
      iconBg: 'bg-accent/15 text-accent border-accent/30',
      button: 'bg-accent text-black hover:bg-accent-hover shadow-[0_0_20px_-4px_rgba(163,230,53,0.45)]',
      icon: <CheckCircle2 className="w-5 h-5" />,
    },
    warning: {
      iconBg: 'bg-warning/15 text-warning border-warning/30',
      button: 'bg-warning text-black hover:opacity-90',
      icon: <AlertTriangle className="w-5 h-5" />,
    },
    danger: {
      iconBg: 'bg-danger/15 text-danger border-danger/30',
      button: 'bg-danger text-white hover:bg-danger/90',
      icon: <ShieldAlert className="w-5 h-5" />,
    },
  };

  return (
    <DialogContext.Provider value={{ confirm, alert }}>
      {children}

      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn"
          onClick={() => handleClose(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0B0F17]/95 border border-white/[0.1] shadow-2xl p-6 space-y-5 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => handleClose(false)}
              className="absolute top-4 right-4 text-mutedText hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition-colors"
              aria-label="Close dialog"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-3.5 pr-6">
              <div className={`p-2.5 rounded-xl border flex-shrink-0 ${variantStyles[dialog.variant].iconBg}`}>
                {variantStyles[dialog.variant].icon || <Info className="w-5 h-5" />}
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-white leading-snug">{dialog.title}</h3>
                <p className="text-xs text-secondaryText leading-relaxed">{dialog.message}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.06]">
              {dialog.mode === 'confirm' && (
                <button
                  type="button"
                  onClick={() => handleClose(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-secondaryText hover:text-white border border-white/[0.08] transition-colors"
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => handleClose(true)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${variantStyles[dialog.variant].button}`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}
