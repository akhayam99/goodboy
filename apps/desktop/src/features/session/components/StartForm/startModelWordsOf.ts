import { recommendationSummary } from '../../../../shared/components/RoutingPicker/recommendationSummary';
import type { RunModelView } from '../StartRun/useRunModel';
import type { StartSettingWords } from './startSettingsOf';

type Params = {
  readonly model: RunModelView;
};

export const startModelWordsOf = ({ model }: Params): StartSettingWords | null => {
  if (!model.isPinned) {
    return null;
  }
  const { provider, model: modelId, effort } = model.effective;
  return { lead: '', value: recommendationSummary({ provider, model: modelId, effort }) };
};
