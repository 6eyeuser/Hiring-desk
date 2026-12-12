import { X } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from './Button';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({ open, title, onClose, children, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="surface surface--raised modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row row--between" style={{ marginBottom: 18 }}>
          <h2 style={{ fontSize: 18 }}>{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close dialog">
            <X size={16} />
          </Button>
        </div>
        {children}
        {footer ? <div className="row" style={{ justifyContent: 'flex-end', marginTop: 20 }}>{footer}</div> : null}
      </div>
    </div>
  );
}
