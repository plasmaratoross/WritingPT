import { useEffect, useRef, type ReactNode } from 'react';

interface InlineConfirmProps {
  /** Accessible name for the confirmation group. */
  label: string;
  message: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  /** Which button gets focus when the panel opens. Defaults to the confirm button. */
  initialFocus?: 'confirm' | 'cancel';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * In-page confirmation panel used for deletes and other destructive actions.
 * Focus moves into the panel on open and returns to the opener on cancel.
 */
export function InlineConfirm({
  label,
  message,
  confirmLabel,
  busyLabel = 'Working…',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  initialFocus = 'confirm',
  onConfirm,
  onCancel,
}: InlineConfirmProps) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (openerRef.current === null) {
      const active = document.activeElement;
      openerRef.current = active instanceof HTMLElement ? active : null;
    }
    const target =
      initialFocus === 'cancel' ? cancelRef.current : confirmRef.current;
    target?.focus();
  }, [initialFocus]);

  return (
    <div
      className={
        tone === 'primary'
          ? 'confirm-panel confirm-panel--primary'
          : 'confirm-panel'
      }
      role="group"
      aria-label={label}
    >
      <p>{message}</p>
      <div className="confirm-panel__actions">
        <button
          ref={confirmRef}
          type="button"
          className={
            tone === 'primary' ? 'button button--primary' : 'button button--danger'
          }
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? busyLabel : confirmLabel}
        </button>
        <button
          ref={cancelRef}
          type="button"
          className="button button--secondary"
          onClick={() => {
            onCancel();
            openerRef.current?.focus();
          }}
          disabled={busy}
        >
          {cancelLabel}
        </button>
      </div>
    </div>
  );
}
