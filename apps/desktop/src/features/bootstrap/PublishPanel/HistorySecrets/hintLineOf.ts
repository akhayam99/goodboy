import type { SecretHint } from '../../../../shared/lib/folderPublish/publishPlan';

type Params = {
  readonly hint: SecretHint | null;
};

export const UNREADABLE = "Goodboy can't read this file.";

export const hintLineOf = ({ hint }: Params): string | null => {
  if (hint === null) {
    return null;
  }
  return hint.kind === 'line' ? `Line ${hint.line} sets a password or token.` : UNREADABLE;
};
