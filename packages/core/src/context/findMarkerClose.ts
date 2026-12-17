type CloseOfRunParams = {
  readonly text: string;
  readonly pair: number;
};

const closeOfRun = ({ text, pair }: CloseOfRunParams): number => {
  let runEnd = pair + 2;
  while (text[runEnd] === '>') {
    runEnd += 1;
  }
  return runEnd - 2;
};

type Params = {
  readonly text: string;
  readonly from: number;
};

export const findMarkerClose = ({ text, from }: Params): number => {
  let isQuoted = false;
  for (let i = from; i < text.length - 1; i += 1) {
    if (text[i] === '"') {
      isQuoted = !isQuoted;
      continue;
    }
    if (!isQuoted && text[i] === '>' && text[i + 1] === '>') {
      return closeOfRun({ text, pair: i });
    }
  }
  const pair = text.indexOf('>>', from);
  return pair === -1 ? -1 : closeOfRun({ text, pair });
};
