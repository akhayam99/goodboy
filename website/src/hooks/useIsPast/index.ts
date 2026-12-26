import { useEffect, useState } from 'react';

type Params = {
  readonly px: number;
};

export const useIsPast = ({ px }: Params) => {
  const [isPast, setIsPast] = useState(false);

  useEffect(() => {
    const update = () => setIsPast(window.scrollY > px);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [px]);

  return isPast;
};
