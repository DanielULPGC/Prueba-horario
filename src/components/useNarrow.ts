import { useEffect, useState } from 'react';

/** Pantalla estrecha (móvil). La impresión en A4 supera este ancho y conserva la semana completa. */
export function useNarrow(query = '(max-width: 639px)') {
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, [query]);
  return narrow;
}
