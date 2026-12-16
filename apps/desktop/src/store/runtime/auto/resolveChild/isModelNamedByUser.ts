import { isModelNamedIn, type DelegateChildSpec } from '@goodboy/core/auto';

type Params = {
  readonly child: DelegateChildSpec;
  readonly userText: string | null;
};

export const isModelNamedByUser = ({ child, userText }: Params): boolean =>
  userText !== null &&
  child.model !== null &&
  isModelNamedIn({ text: userText, model: child.model });
