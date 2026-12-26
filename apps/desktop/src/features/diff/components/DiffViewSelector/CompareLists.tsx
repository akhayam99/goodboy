import { ICON_SIZE, ICON_WEIGHT, SelectableRow } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { moveRowFocus } from '../../../../shared/utils/moveRowFocus';
import type { CompareList } from './compareListsOf';

type Props = {
  readonly lists: ReadonlyArray<CompareList>;
  readonly onClose: () => void;
};

export const CompareLists = ({ lists, onClose }: Props) => (
  <div
    data-compare-lists=""
    className="flex min-w-0 flex-col gap-tight p-1 pt-0"
    onKeyDown={(event) => moveRowFocus({ event })}
  >
    {lists.map((list) => (
      <div key={list.id} role="group" aria-label={list.label} className="flex min-w-0 flex-col">
        <span aria-hidden className="px-2 py-1 text-meta text-faint-foreground">
          {list.label}
        </span>
        {list.rows.map((row) => (
          <SelectableRow
            key={row.id}
            selected={false}
            isPressed={row.isCurrent}
            onClick={() => {
              onClose();
              row.onPick();
            }}
            className="min-h-7 items-center gap-tight px-2 text-ui text-foreground"
          >
            <span className="min-w-0 flex-1 truncate">{row.label}</span>
            {row.hint === null ? null : (
              <span className="shrink-0 text-meta text-faint-foreground">{row.hint}</span>
            )}
            {row.isCurrent ? (
              <Check
                size={ICON_SIZE.mark}
                weight={ICON_WEIGHT.check}
                aria-hidden
                className="shrink-0"
              />
            ) : null}
          </SelectableRow>
        ))}
      </div>
    ))}
  </div>
);
