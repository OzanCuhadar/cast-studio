/** Right-click menu on a diagram box or arrow. */
import { useEffect } from 'react';

export interface MenuState {
  x: number;
  y: number;
  type: 'node' | 'edge';
  id: string;
}

export interface MenuAction {
  label: string;
  onSelect: () => void;
  danger?: boolean;
}

export function ContextMenu({
  menu,
  actions,
  onClose,
}: {
  menu: MenuState;
  actions: MenuAction[];
  onClose: () => void;
}) {
  // Esc or a click anywhere else closes the menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onDown = () => onClose();
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [onClose]);

  return (
    <ul
      role="menu"
      className="absolute z-50 min-w-48 rounded-lg border border-line bg-surface py-1 text-sm shadow-xl"
      style={{ left: menu.x, top: menu.y }}
      // Keep the window listener from closing the menu before a click on it lands.
      onPointerDown={(e) => e.stopPropagation()}
    >
      {actions.map((a) => (
        <li key={a.label} role="none">
          <button
            type="button"
            role="menuitem"
            className={`w-full px-3 py-1.5 text-left hover:bg-ink/5 ${a.danger ? 'text-missing' : ''}`}
            onClick={() => {
              a.onSelect();
              onClose();
            }}
          >
            {a.label}
          </button>
        </li>
      ))}
    </ul>
  );
}
