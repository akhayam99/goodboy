import { NAMES } from '../../../shared/utils/names';
import type { RetiredName } from '../RetiredName';

export const RETIRED: ReadonlyArray<RetiredName> = [
  {
    id: 'goodboy-the-assistant',
    pattern:
      /\b(?:Ask|Tell|Talk to|Talking to|speak to|ask|Not for|Model for|Open or close|[Cc]onversation with) Goodboy\b|\bGoodboy(?: chat\b|, when you speak\b)/,
    use: NAMES.assistant,
  },
];
