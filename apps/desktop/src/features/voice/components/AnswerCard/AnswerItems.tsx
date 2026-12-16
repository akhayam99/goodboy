import { SelectableRow } from '@goodboy/ui';
import type { AnswerItem } from '../../../commands/answer';
import { openAnswerTarget } from '../../openAnswerTarget';

type Props = {
  readonly items: ReadonlyArray<AnswerItem>;
  readonly label: string;
};

export const AnswerItems = ({ items, label }: Props) => (
  <ul aria-label={label} data-voice-answer-items="" className="flex min-w-0 flex-col">
    {items.map((item) => (
      <li key={item.key} className="flex min-w-0">
        <SelectableRow
          selected={false}
          onClick={() => openAnswerTarget({ target: item.target })}
          className="h-10 min-w-0 items-center gap-tight px-2"
        >
          <span className="min-w-0 flex-1 truncate text-ui text-foreground">{item.label}</span>
          {item.detail === null ? null : (
            <span className="shrink-0 text-meta text-muted-foreground">{item.detail}</span>
          )}
        </SelectableRow>
      </li>
    ))}
  </ul>
);
