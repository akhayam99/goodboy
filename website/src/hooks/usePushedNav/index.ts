import { useEffect, useRef } from 'react';

const SHIFT_PROPERTY = '--nav-shift';
const DOCK_PROPERTY = '--rail-dock';
const NEAR_ATTRIBUTE = 'data-rail-near';
const DOCKED_ATTRIBUTE = 'data-rail-docked';
const NAV_HEIGHT_PX = 76;
const DOCK_START_PX = 160;
const DOCKED_TOP_PX = 36;

export const usePushedNav = () => {
  const markRef = useRef<HTMLDivElement>(null);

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
      const travelled = (DOCK_START_PX - top) / (DOCK_START_PX - NAV_HEIGHT_PX);
      root.style.setProperty(SHIFT_PROPERTY, `${shift}px`);
      root.style.setProperty(DOCK_PROPERTY, Math.min(1, Math.max(0, travelled)).toFixed(3));
      root.toggleAttribute(NEAR_ATTRIBUTE, travelled >= 0.5);
      root.toggleAttribute(DOCKED_ATTRIBUTE, top <= DOCKED_TOP_PX);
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
      root.style.removeProperty(DOCK_PROPERTY);
      root.removeAttribute(NEAR_ATTRIBUTE);
      root.removeAttribute(DOCKED_ATTRIBUTE);
    };
  }, []);

  return markRef;
};
