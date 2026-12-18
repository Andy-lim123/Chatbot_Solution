import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  typedConfirmation?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmDialog({ title, description, confirmLabel, destructive = false, busy = false, typedConfirmation, onCancel, onConfirm }: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  return (
    <dialog ref={dialogRef} className="admin-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-description" onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
      <button className="admin-icon-button admin-dialog__close" aria-label="Cancel confirmation" onClick={onCancel} disabled={busy}><X size={18} aria-hidden="true" /></button>
      <span className={`admin-dialog__symbol${destructive ? ' is-destructive' : ''}`}><AlertTriangle size={22} aria-hidden="true" /></span>
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-description">{description}</p>
      {typedConfirmation && <div className="admin-field"><label htmlFor="typed-confirmation">Type <strong>{typedConfirmation}</strong> to confirm</label><input id="typed-confirmation" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" disabled={busy} /></div>}
      <div className="admin-dialog__actions">
        <button className="admin-button admin-button--secondary" onClick={onCancel} disabled={busy}>Cancel</button>
        <button className={`admin-button ${destructive ? 'admin-button--danger' : 'admin-button--primary'}`} onClick={onConfirm} disabled={busy || Boolean(typedConfirmation && typed !== typedConfirmation)}>{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </dialog>
  );
}
