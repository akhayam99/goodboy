import { SelectableRow } from '@goodboy/ui';
import { openGuideChapter } from '../../../shared/navigation/openGuideChapter';

type Props = {
  readonly id: string;
  readonly title: string;
};

export const HelpChapterRow = ({ id, title }: Props) => (
  <li>
    <SelectableRow
      selected={false}
      className="items-center justify-between gap-default px-2 py-1 text-ui text-foreground"
      onClick={() => openGuideChapter({ id })}
    >
      <span className="min-w-0 truncate">{title}</span>
      <span className="shrink-0 text-meta text-muted-foreground">Guide</span>
    </SelectableRow>
  </li>
);
