import { shownTokensOf } from '../../../../shared/utils/shownTokensOf';
import { formatInteger } from '../../../../shared/utils/formatInteger';

type Params = {
  readonly prompt: string;
  readonly heldTokens: number | null;
  readonly window: number | null;
};

const NEAR_LIMIT = 0.85;
const SHOWN_STEP = 1_000;

export const contextWarningOf = ({ prompt, heldTokens, window }: Params): string | null => {
  if (window === null || window <= 0) {
    return null;
  }
  const tokens = (heldTokens ?? 0) + shownTokensOf({ text: prompt });
  const share = tokens / window;
  if (share < NEAR_LIMIT) {
    return null;
  }
  const shown = formatInteger(Math.round(tokens / SHOWN_STEP) * SHOWN_STEP);
  return `With this message the chat takes about ${shown} of ${formatInteger(window)} tokens (${Math.round(share * 100)}%). Consider /compact.`;
};
