import type { ModelOutcomeRow as ModelOutcome } from '@goodboy/db/model-outcomes';
import { STRIPED_MIN_ROWS, STRIPED_TABLE, ScrollFade, cn } from '@goodboy/ui';
import { AgentKindChip } from '../../../../../shared/components/AgentKindChip';
import { ROLE_LABEL, kindForRole } from '../../../../session/agent-kind';
import { ModelOutcomeRow } from './ModelOutcomeRow';

type Props = {
  readonly rows: ReadonlyArray<ModelOutcome>;
};

const COLUMN_COUNT = 6;

const HEAD = 'px-2 py-2 align-bottom';

const HEAD_RIGHT = 'px-2 py-2 text-right align-bottom';

export const ModelOutcomesTable = ({ rows }: Props) => {
  const roles = [...new Set(rows.map((row) => row.role))];
  const isStriped = rows.length >= STRIPED_MIN_ROWS;
  return (
    <ScrollFade orientation="horizontal" className="max-w-full">
      <table
        className={cn('w-full min-w-[42rem] text-left text-meta', STRIPED_TABLE)}
        aria-label="Job results by model"
      >
        <thead className="text-meta text-faint-foreground">
          <tr>
            <th className={HEAD}>Model</th>
            <th className={HEAD_RIGHT}>Jobs</th>
            <th className={HEAD_RIGHT}>Checks green first time</th>
            <th className={HEAD_RIGHT}>Continued</th>
            <th className={HEAD_RIGHT}>Did not finish</th>
            <th className={HEAD_RIGHT}>Cost per green job</th>
          </tr>
        </thead>
        {roles.map((role) => (
          <tbody key={role}>
            <tr>
              <th scope="rowgroup" colSpan={COLUMN_COUNT} className="px-2 py-2">
                <span className="flex items-center gap-tight text-ui font-normal text-foreground">
                  <AgentKindChip kind={kindForRole({ role })} density="glyph" isDecorative />
                  {ROLE_LABEL[role]}
                </span>
              </th>
            </tr>
            {rows
              .filter((row) => row.role === role)
              .map((row) => (
                <ModelOutcomeRow
                  key={`${row.provider}//${row.model}`}
                  row={row}
                  isStriped={isStriped}
                />
              ))}
          </tbody>
        ))}
      </table>
    </ScrollFade>
  );
};
