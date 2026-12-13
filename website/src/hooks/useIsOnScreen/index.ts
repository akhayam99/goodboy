import { useEffect, useRef, useState } from 'react';

export const useIsOnScreen = () => {
  const ref = useRef<HTMLElement | null>(null);
  const [isOnScreen, setIsOnScreen] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (node === null || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setIsOnScreen(entry?.isIntersecting === true);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return { ref, isOnScreen };
};
