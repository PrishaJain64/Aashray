/* ModalDialog - a native <dialog> opened with showModal() while `open` is true. */
import { useEffect, useRef } from 'react';

export default function ModalDialog({ open, onClose, labelledBy, closeLabel = 'Close', children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    } else if (!open && dlg.open) {
      if (typeof dlg.close === 'function') dlg.close();
      else dlg.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // a click on the dark backdrop
      }}
    >
      <button className="x" type="button" aria-label={closeLabel} onClick={onClose}>
        ×
      </button>
      {open && children}
    </dialog>
  );
}
