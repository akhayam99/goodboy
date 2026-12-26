import { Checkbox, ScrollFade } from '@goodboy/ui';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { CommitPanelState } from '../../hooks/useCommitPanel';

type Props = {
  readonly panel: CommitPanelState;
};

export const CommitFileList = ({ panel }: Props) => {
  const { rows, tickedCount } = panel;
  const isEveryTicked = tickedCount === rows.length;
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {rows.length > 1 ? (
        <Checkbox
          checked={isEveryTicked}
          onChange={() => panel.toggleAll({ isTicked: !isEveryTicked })}
          label={
            isEveryTicked
              ? `All ${countNoun({ count: rows.length, one: 'file' })}`
              : `${tickedCount} of ${countNoun({ count: rows.length, one: 'file' })}`
          }
          className="text-meta text-muted-foreground"
        />
      ) : null}
      <ScrollFade className="max-h-60" fadeFrom="subtle">
        <ul className="flex min-w-0 flex-col gap-tight">
          {rows.map((row) => (
            <li key={row.path} className="flex min-h-6 min-w-0 items-center">
              <Checkbox
                checked={row.isTicked}
                onChange={() => panel.toggle({ path: row.path })}
                label={
                  <span className="flex min-w-0 items-baseline gap-tight">
                    <span className="min-w-0 truncate text-code text-foreground">{row.path}</span>
                    {row.note === null ? null : (
                      <span className="shrink-0 text-meta text-muted-foreground">{row.note}</span>
                    )}
                  </span>
                }
                className="min-w-0"
              />
            </li>
          ))}
        </ul>
      </ScrollFade>
    </div>
  );
};
