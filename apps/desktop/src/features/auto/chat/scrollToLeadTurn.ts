import { releaseFollowAt } from '../../chat/releaseFollowAt';

const MAX_FRAMES = 90;

type Params = {
  readonly runId: string;
};

type FrameParams = Params & {
  readonly frame: number;
};

const findTurn = ({ runId }: Params): Element | null =>
  [...document.querySelectorAll('[data-lead-runs]')].find((element) =>
    (element.getAttribute('data-lead-runs') ?? '').split(' ').includes(runId),
  ) ?? null;

const tryScroll = ({ runId, frame }: FrameParams): void => {
  const target = findTurn({ runId });
  if (target !== null) {
    releaseFollowAt({ element: target });
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  if (frame >= MAX_FRAMES) {
    return;
  }
  requestAnimationFrame(() => tryScroll({ runId, frame: frame + 1 }));
};

export const scrollToLeadTurn = ({ runId }: Params): void => tryScroll({ runId, frame: 0 });
