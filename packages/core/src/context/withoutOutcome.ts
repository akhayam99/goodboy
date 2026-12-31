import { scanOutcome } from './scanOutcome';

type Params = {
  readonly text: string;
};

export const withoutOutcome = ({ text }: Params): string => {
  const { blocks, strays, openTailAt } = scanOutcome({ text });
  const cuts = [...blocks, ...strays].sort((a, b) => a.start - b.start);
  const parts: string[] = [];
  let from = 0;
  for (const cut of cuts) {
    parts.push(text.slice(from, cut.start));
    from = cut.end;
  }
  parts.push(text.slice(from, openTailAt === null ? text.length : Math.max(from, openTailAt)));
  return parts.join('');
};
