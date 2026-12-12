import { openGuideChapter } from '../../../shared/navigation/openGuideChapter';

type Props = {
  readonly id: string;
  readonly title: string;
};

export const HelpChapterRow = ({ id, title }: Props) => (
  <li>
    <button
      type="button"
      className="flex w-full items-center justify-between gap-default rounded-md px-2 py-1 text-left text-ui text-foreground hover:bg-hover"
      onClick={() => openGuideChapter({ id })}
    >
      <span className="min-w-0 truncate">{title}</span>
      <span className="shrink-0 text-meta text-muted-foreground">Guide</span>
    </button>
  </li>
);
