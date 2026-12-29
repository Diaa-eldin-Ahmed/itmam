import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { X } from 'lucide-preact';

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
}

export function BottomSheet({ title, onClose, children }: BottomSheetProps) {
  const startY = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  const onTouchStart = (e: TouchEvent) => {
    const first = e.touches[0];
    if (first) startY.current = first.clientY;
  };

  const onTouchMove = (e: TouchEvent) => {
    const first = e.touches[0];
    if (startY.current === null || !first) return;
    const delta = first.clientY - startY.current;
    if (delta > 0) setDragY(delta);
  };

  const onTouchEnd = () => {
    if (dragY > 85) {
      onClose();
    } else {
      setDragY(0);
    }
    startY.current = null;
  };

  return (
    <div
      class="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        class="sheet-panel"
        style={dragY > 0 ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div class="sheet-handle" aria-hidden="true" />
        <div class="sheet-header">
          <h2 class="sheet-title">{title}</h2>
          <button type="button" class="sheet-close" onClick={onClose} aria-label="إغلاق">
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
