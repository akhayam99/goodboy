import { cutText } from '@goodboy/core/voice';
import { countNoun } from '../../../../shared/utils/countNoun';
import { guideIndexSlot } from '../../guide/guideIndexSlot';
import { GUIDE_REF_KIND } from '../../guide/guideRefKind';
import { guideRowLabelOf } from '../../guide/guideRowLabelOf';
import { searchGuide } from '../../guide/searchGuide';
import type { LookBase } from './lookParams';

type Params = Pick<LookBase, 'handles'> & {
  readonly query: string;
};

const TEXT_MAX = 600;
const NOTHING = 'The guide has nothing on those words. Say so, and make nothing up.';

export const lookGuide = ({ handles, query }: Params) => {
  const index = guideIndexSlot.index;
  if (index === null) {
    return null;
  }
  const found = searchGuide({ sections: index.sections, query });
  if (found.length === 0) {
    return { sections: [], note: NOTHING, concluded: 'Nothing in the guide' };
  }
  return {
    sections: found.map((section) => ({
      opens: handles.handleOf({ kind: GUIDE_REF_KIND, value: section.chapterId }),
      page: guideRowLabelOf({ title: index.titles[section.chapterId] ?? section.page }),
      about:
        section.page === section.heading ? section.page : `${section.page}: ${section.heading}`,
      text: cutText({ text: section.text, max: TEXT_MAX }),
    })),
    concluded: countNoun({ count: found.length, one: 'guide section' }),
  };
};
