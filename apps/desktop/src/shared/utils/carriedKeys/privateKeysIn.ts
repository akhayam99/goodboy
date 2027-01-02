type Params = {
  readonly text: string;
};

const MAX_LENGTH = 20_000;
const MARK = /-----(BEGIN|END) [A-Z0-9 ]{0,40}PRIVATE KEY-----/g;
const BODY_WITHOUT_END = /[A-Za-z0-9+/=\s\\>]*/y;

export const privateKeysIn = ({ text }: Params): ReadonlyArray<string> => {
  const marks = [...text.matchAll(MARK)];
  return marks.flatMap((mark, index) => {
    if (mark[1] !== 'BEGIN') {
      return [];
    }
    const next = marks[index + 1];
    const end = next?.[1] === 'END' ? next.index + next[0].length : null;
    if (end !== null && end - mark.index <= MAX_LENGTH) {
      return [text.slice(mark.index, end)];
    }
    const bodyStart = mark.index + mark[0].length;
    BODY_WITHOUT_END.lastIndex = bodyStart;
    const body = BODY_WITHOUT_END.exec(text)?.[0] ?? '';
    return [text.slice(mark.index, bodyStart + body.length).trimEnd()];
  });
};
