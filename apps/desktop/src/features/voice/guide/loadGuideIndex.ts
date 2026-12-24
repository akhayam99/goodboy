import type { GuideIndex } from './guideIndex';
import { guideIndexSlot } from './guideIndexSlot';

export const loadGuideIndex = async (): Promise<GuideIndex> => {
  if (guideIndexSlot.index !== null) {
    return guideIndexSlot.index;
  }
  const { GUIDE_INDEX } = await import('./guideIndex');
  guideIndexSlot.index = GUIDE_INDEX;
  return GUIDE_INDEX;
};
