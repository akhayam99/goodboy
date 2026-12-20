import { openWorkspacePage } from '../workspace/openWorkspacePage';
import { MODELS_PAGE_SECTION } from './isModelsPage';

type Params = {
  readonly section?: string;
};

export const openModelsSettings = ({ section = MODELS_PAGE_SECTION }: Params = {}): void => {
  openWorkspacePage({ section });
};
