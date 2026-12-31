import { ownWordsOf } from '../../ownWordsOf';

type Params = {
  readonly text: string;
};

const FENCE = /^(?:`{3,}|~{3,})/;

export const plainWordsOf = ({ text }: Params): string => {
  const kept: string[] = [];
  let opened: string | null = null;
  for (const line of ownWordsOf({ text }).split('\n')) {
    const written = line.trim();
    const mark = FENCE.exec(written)?.[0] ?? '';
    if (opened === null && mark !== '') {
      opened = mark;
      continue;
    }
    if (opened === null) {
      kept.push(line);
      continue;
    }
    if (mark.startsWith(opened) && written === mark) {
      opened = null;
    }
  }
  return kept.join('\n').trim();
};
