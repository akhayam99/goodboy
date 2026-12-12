import { useContext, useEffect, type RefObject } from 'react';
import { ToastLiftContext } from '../toastLiftContext';
import { toastLiftOf } from '../toastLiftOf';

const LIFT_GAP_PX = 8;

type Params = {
  readonly ref: RefObject<HTMLElement | null>;
};

export const useToastLift = ({ ref }: Params) => {
  const lift = useContext(ToastLiftContext);
  const setLift = lift?.setLift;
  useEffect(() => {
    const el = ref.current;
    if (setLift === undefined || el === null) {
      return;
    }
    const id = crypto.randomUUID();
    const measure = () => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      setLift({
        id,
        bottom: toastLiftOf({
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          composer: { left, right, top, bottom },
          gap: LIFT_GAP_PX,
        }),
      });
    };
    measure();
    let frame = 0;
    const schedule = () => {
      if (frame !== 0) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(el);
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', measure);
    return () => {
      if (frame !== 0) {
        cancelAnimationFrame(frame);
      }
      mutations.disconnect();
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      setLift({ id, bottom: null });
    };
  }, [ref, setLift]);
};
