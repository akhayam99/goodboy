import { isModelNamedIn, type DelegateChildSpec } from '@goodboy/core/auto';
import { parseModelMenuName } from '@goodboy/core/orchestrator';

type Params = {
  readonly child: DelegateChildSpec;
  readonly userText: string | null;
};

const PROVIDER_WORD = /^claude\s+/i;

export const isModelNamedByUser = ({ child, userText }: Params): boolean => {
  if (userText === null || child.model === null) {
    return false;
  }
  const { name } = parseModelMenuName({ text: child.model });
  const spelled = name === '' ? child.model : name;
  return [spelled, spelled.replace(PROVIDER_WORD, '')].some(
    (model) => model !== '' && isModelNamedIn({ text: userText, model }),
  );
};
