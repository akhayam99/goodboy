import { useEffect, useRef, useState } from 'react';

const SHIFT_PROPERTY = '--nav-shift';
const NAV_HEIGHT_PX = 76;
const STUCK_TOP_PX = 12;

export const usePushedNav = () => {
  const markRef = useRef<HTMLDivElement>(null);
  const [isStuck, setIsStuck] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const mark = markRef.current;
      if (mark === null) {
        return;
      }
      const { top } = mark.getBoundingClientRect();
      const shift = Math.min(0, Math.max(-NAV_HEIGHT_PX, top - NAV_HEIGHT_PX));
      root.style.setProperty(SHIFT_PROPERTY, `${shift}px`);
      setIsStuck(top <= STUCK_TOP_PX);
    };
    const schedule = () => {
      if (frame === 0) {
        frame = requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      root.style.removeProperty(SHIFT_PROPERTY);
    };
  }, []);

  return { markRef, isStuck };
};
