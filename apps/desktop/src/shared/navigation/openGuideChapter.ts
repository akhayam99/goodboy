import { useAppStore } from '../../store';
import { requestGuideChapter } from './guideChapterRequest';

type Params = {
  readonly id: string;
};

export const openGuideChapter = ({ id }: Params): void => {
  requestGuideChapter(id);
  useAppStore.getState().navigate({ studio: { kind: 'guide' } });
};
