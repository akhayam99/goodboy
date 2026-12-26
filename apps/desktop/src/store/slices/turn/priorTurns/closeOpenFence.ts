type Params = {
  readonly text: string;
};

const FENCE = /^`{3,}/;

export const closeOpenFence = ({ text }: Params): string => {
  let open: string | null = null;
  for (const line of text.split('\n')) {
    const fence = FENCE.exec(line)?.[0];
    if (fence === undefined) {
      continue;
    }
    if (open === null) {
      open = fence;
      continue;
    }
    if (line.trim() === fence && fence.length >= open.length) {
      open = null;
    }
  }
  return open === null ? text : `${text}\n${open}`;
};
