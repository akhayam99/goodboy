import type { TurnEffortCount, TurnRoleEntry } from '@goodboy/db';
import type { ModelOutcomeRow } from '@goodboy/db/model-outcomes';
import { ChevronRight } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, cn, formatUsd } from '@goodboy/ui';
import { AgentKindChip } from '../../../../shared/components/AgentKindChip';
import { RoutingLabel } from '../../../../shared/components/RoutingLabel';
import { UNKNOWN_VALUE } from '../../../../shared/utils/unknownValue';
import { EFFORT_LABEL } from '../../../chat/utils/chat-constants';
import { ROLE_LABEL, kindForRole } from '../../../session/agent-kind';
import { turnShareOf } from '../../lib';
import { firstGreenTextOf } from '../../utils/firstGreenTextOf';

type Props = {
  readonly entry: TurnRoleEntry;
  readonly outcomes: ReadonlyArray<ModelOutcomeRow>;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
};

type EffortParams = {
  readonly efforts: ReadonlyArray<TurnEffortCount>;
};

type UsdParams = {
  readonly value: number | null;
};

const COLUMN_COUNT = 7;

const ROLE_NAMES: ReadonlyMap<string, string> = new Map(Object.entries(ROLE_LABEL));

const CELL = 'px-2 py-2';

const NUMBER_CELL = 'px-2 py-2 text-right tabular-nums';

const EFFORT_NAMES: ReadonlyMap<string, string> = new Map(Object.entries(EFFORT_LABEL));

const effortText = ({ efforts }: EffortParams): string => {
  const top = efforts.find((entry) => entry.effort !== null);
  if (top === undefined || top.effort === null) {
    return 'Not set';
  }
  const label = EFFORT_NAMES.get(top.effort) ?? top.effort;
  const whole = efforts.reduce((sum, entry) => sum + entry.turns, 0);
  return `${label} ${turnShareOf({ part: top.turns, whole }) ?? UNKNOWN_VALUE}`;
};

const usdText = ({ value }: UsdParams): string =>
  value === null ? UNKNOWN_VALUE : formatUsd(value);

export const AgentRoleRow = ({ entry, outcomes, isOpen, onToggle }: Props) => {
  const name = ROLE_NAMES.get(entry.role) ?? entry.role;
  const isKnownRole = ROLE_NAMES.has(entry.role);
  const top = entry.models[0];
  const more = entry.models.length - 1;
  const roleOutcomes = outcomes.filter((outcome) => outcome.role === entry.role);
  const hasOutcomes = roleOutcomes.length > 0;
  return (
    <>
      <tr data-role={entry.role} className="hover:[&>*]:bg-hover">
        <td className={CELL}>
          <Button
            variant="ghost"
            size="xs"
            aria-expanded={isOpen}
            aria-label={`${name} models`}
            onClick={onToggle}
            className="min-w-0 max-w-full justify-start gap-2"
          >
            <ChevronRight
              size={ICON_SIZE.row}
              aria-hidden
              className={cn(
                'shrink-0 text-faint-foreground motion-safe:transition-transform',
                isOpen && 'rotate-90',
              )}
            />
            {isKnownRole ? (
              <AgentKindChip
                kind={kindForRole({ role: entry.role })}
                density="glyph"
                isDecorative
              />
            ) : null}
            <span className="min-w-0 truncate text-ui text-foreground">{name}</span>
          </Button>
        </td>
        <td className={cn(NUMBER_CELL, 'text-foreground')}>{entry.turns}</td>
        <td className={CELL}>
          {top === undefined ? null : (
            <span className="flex min-w-0 items-center gap-1">
              <RoutingLabel provider={top.provider} model={top.model} className="min-w-0" />
              {more > 0 ? <span className="shrink-0 text-faint-foreground">+{more}</span> : null}
            </span>
          )}
        </td>
        <td className={cn(CELL, 'text-muted-foreground')}>
          {effortText({ efforts: entry.efforts })}
        </td>
        <td className={cn(NUMBER_CELL, 'text-foreground')}>{usdText({ value: entry.costUsd })}</td>
        <td className={cn(NUMBER_CELL, 'text-muted-foreground')}>
          {usdText({ value: entry.costPerTurnUsd })}
        </td>
        <td className={cn(NUMBER_CELL, 'text-muted-foreground')}>
          {turnShareOf({ part: entry.pinnedTurns, whole: entry.knownTurns }) ?? 'Not known'}
        </td>
      </tr>
      {isOpen ? (
        <tr data-detail={entry.role}>
          <td colSpan={COLUMN_COUNT} className="px-2 pb-2 pt-1">
            <div className="flex flex-col gap-2 rounded-md border border-border-soft bg-fill py-2">
              <table className="w-full text-left text-meta" aria-label={`${name} models`}>
                <thead className="text-meta text-faint-foreground">
                  <tr>
                    <th className={CELL}>Model</th>
                    <th className={cn(CELL, 'text-right')}>Turns</th>
                    <th className={CELL}>Effort</th>
                    <th className={cn(CELL, 'text-right')}>Cost</th>
                    <th className={cn(CELL, 'text-right')}>Failed</th>
                    {hasOutcomes ? (
                      <th className={cn(CELL, 'text-right')}>Green first time</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {entry.models.map((model) => (
                    <tr key={`${model.provider}//${model.model}`}>
                      <td className={CELL}>
                        <RoutingLabel provider={model.provider} model={model.model} />
                      </td>
                      <td className={cn(NUMBER_CELL, 'text-foreground')}>{model.turns}</td>
                      <td className={cn(CELL, 'text-muted-foreground')}>
                        {effortText({ efforts: model.efforts })}
                      </td>
                      <td className={cn(NUMBER_CELL, 'text-foreground')}>
                        {usdText({ value: model.costUsd })}
                      </td>
                      <td
                        className={cn(
                          NUMBER_CELL,
                          model.failedTurns === 0
                            ? 'text-faint-foreground'
                            : 'text-muted-foreground',
                        )}
                      >
                        {model.failedTurns}
                      </td>
                      {hasOutcomes ? (
                        <td className={cn(NUMBER_CELL, 'text-foreground')}>
                          {firstGreenTextOf({ outcomes: roleOutcomes, model })}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
              {entry.knownTurns > 0 ? (
                <p className="px-2 text-meta text-muted-foreground">
                  Models you picked: {entry.pinnedTurns} turns. Lead&apos;s pick:{' '}
                  {entry.leadPickTurns} turns. Fallback: {entry.fallbackTurns} turns. Best
                  candidate: {entry.bestTurns} turns. Known for {entry.knownTurns} of {entry.turns}{' '}
                  turns.
                </p>
              ) : null}
              {entry.pricedTurns < entry.turns ? (
                <p className="px-2 text-meta text-muted-foreground">
                  Cost is known for {entry.pricedTurns} of {entry.turns} turns.
                </p>
              ) : null}
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
};
