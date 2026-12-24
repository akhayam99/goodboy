import type { VoiceTurnItem } from '@goodboy/types';

type Params = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export const answerTextOf = ({ items }: Params): string | null => {
  const texts = items.flatMap((item) => (item.kind === 'answer' ? [item.markdown] : []));
  return texts.length === 0 ? null : texts.join(' ');
};
