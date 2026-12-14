import { cn, tintClasses } from '@goodboy/ui';
import { needYouWords } from '../needYouWords';

type Props = {
  readonly count: number;
  readonly tone: 'danger' | 'warning';
};

export const WorkspaceAttentionMark = ({ count, tone }: Props) => (
  <span
    aria-hidden
    data-workspace-attention={tone}
    className={cn('shrink-0 text-meta tabular-nums', tintClasses(tone).text)}
  >
    {needYouWords({ count })}
  </span>
);
