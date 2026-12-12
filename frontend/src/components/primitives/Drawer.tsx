import { X } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from './Button';

interface DrawerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function Drawer({ open, title, onClose, children }: DrawerProps) {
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
    <div className="modal-backdrop" style={{ placeItems: 'stretch end' }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="surface surface--raised drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="row row--between" style={{ marginBottom: 18 }}>
          <h2 style={{ fontSize: 18 }}>{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close panel">
            <X size={16} />
          </Button>
        </div>
        {children}
      </aside>
    </div>
  );
}
