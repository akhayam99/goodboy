import type { HeldMode } from '../../../../shared/hooks/useHeldSlots/heldMode';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import { OVERVIEW_SECTIONS, type OverviewSection } from './overviewSections';

type Params = {
  readonly hold: Pick<PointerHold, 'isPressed' | 'over'>;
  readonly section: OverviewSection;
};

export const sectionHoldOf = ({ hold, section }: Params): HeldMode => {
  if (hold.isPressed) {
    return 'frozen';
  }
  const under = hold.over?.getAttribute('data-overview-section') ?? null;
  const pointed = OVERVIEW_SECTIONS.findIndex((name) => name === under);
  const own = OVERVIEW_SECTIONS.indexOf(section);
  if (pointed === -1 || own > pointed) {
    return 'free';
  }
  return own === pointed ? 'own' : 'frozen';
};
