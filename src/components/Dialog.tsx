import React, { useEffect, useRef, useState } from 'react';

const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]';
const stack: HTMLDivElement[] = [];

type Props = React.HTMLAttributes<HTMLDivElement> & { onClose: () => void };

/** Capa modal: mantiene el foco dentro, se cierra con Esc y devuelve el foco al salir. */
export function Dialog({ onClose, children, ...rest }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Se lee al crear el diálogo, antes de que otro componente mueva el foco.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  useEffect(() => {
    const node = ref.current!;
    const items = () =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0,
      );
    stack.push(node);
    if (!node.contains(document.activeElement)) items()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== node || e.defaultPrevented) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = items();
      if (!list.length) return;
      const at = list.indexOf(document.activeElement as HTMLElement);
      const edge = e.shiftKey ? at <= 0 : at === -1 || at === list.length - 1;
      if (edge) {
        e.preventDefault();
        list[e.shiftKey ? list.length - 1 : 0].focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(node), 1);
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  return (
    <div ref={ref} {...rest}>
      {children}
    </div>
  );
}
