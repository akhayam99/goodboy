import { fenceOf } from './fenceOf';

type Params = {
  readonly text: string;
};

export const closeOpenFence = ({ text }: Params): string => {
  let open: string | null = null;
  for (const line of text.split('\n')) {
    const fence = fenceOf({ line });
    if (fence === null) {
      continue;
    }
    if (open === null) {
      open = fence.marks;
      continue;
    }
    if (fence.info === '' && fence.marks.startsWith(open)) {
      open = null;
    }
  }
  return open === null ? text : `${text}\n${open}`;
};
