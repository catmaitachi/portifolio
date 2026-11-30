import { useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from '~/hooks/useReducedMotion';

/**
 * Liga uma vez, quando 20% do elemento entra na tela, e não desliga mais: é a
 * entrada de um bloco do Pôster, e não um estado de rolagem. Com movimento
 * reduzido já começa ligado, e nada espera para aparecer.
 */
export function useVisto<T extends Element>(): [RefObject<T | null>, boolean] {
  const reduz = useReducedMotion();
  const ref = useRef<T>(null);
  const [visto, setVisto] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visto || reduz) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setVisto(true);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visto, reduz]);

  return [ref, visto || reduz];
}
