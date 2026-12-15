import { useState, type FormEvent } from 'react';
import { Button, formatUsd, Input } from '@goodboy/ui';
import type { AutoTreeId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { parseSpendLimit } from '../../budget/parseSpendLimit';
import { pausingSessionCapOf } from '../../budget/pausingSessionCapOf';
import { raisedCapTotalOf } from './raisedCapTotalOf';
import { sessionLimitFirstOf } from './sessionLimitFirstOf';
import { useAutoTreeCap } from './useAutoTreeCap';

type Props = {
  readonly treeId: AutoTreeId;
  readonly capUsd: number;
  readonly stepsUsd: ReadonlyArray<number>;
  readonly sessionId: SessionId;
  readonly onRaised: (params: LeadBudgetRaised) => void;
};

export type LeadBudgetRaised = {
  readonly capUsd: number;
};

type RaiseParams = {
  readonly usd: number;
};

type SubmitParams = {
  readonly event: FormEvent<HTMLFormElement>;
};

type StepLabelParams = {
  readonly stepUsd: number;
};

const INPUT_LABEL = 'New budget in dollars';

const stepLabelOf = ({ stepUsd }: StepLabelParams): string =>
  `Raise budget by ${formatUsd(stepUsd)}`;

export const LeadBudgetRaiseForm = ({ treeId, capUsd, stepsUsd, sessionId, onRaised }: Props) => {
  const save = useAutoTreeCap({ sessionId, treeId });
  const sessionCapUsd = useAppStore((state) =>
    pausingSessionCapOf({ budget: state.sessionBudgets[sessionId] }),
  );
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const parsed = parseSpendLimit(draft);
  const isInvalid = draft.trim() !== '' && (parsed === null || parsed <= capUsd);
  const canSet = parsed !== null && parsed > capUsd && !isBusy;

  const raise = async ({ usd }: RaiseParams): Promise<void> => {
    if (isBusy) {
      return;
    }
    const sessionFirst = sessionLimitFirstOf({ sessionCapUsd, usd });
    if (sessionFirst !== null) {
      setError(sessionFirst);
      return;
    }
    setIsBusy(true);
    setError(null);
    const failure = await save({ expectedCapUsd: capUsd, capUsd: usd });
    setIsBusy(false);
    if (failure !== null) {
      setError(failure);
      return;
    }
    setDraft('');
    onRaised({ capUsd: usd });
  };

  const submit = ({ event }: SubmitParams): void => {
    event.preventDefault();
    if (parsed !== null && canSet) {
      void raise({ usd: parsed });
    }
  };

  const message = isInvalid ? `Enter an amount above ${formatUsd(capUsd)}.` : error;

  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <div className="flex flex-wrap items-center gap-tight">
        {stepsUsd.map((stepUsd, index) => (
          <Button
            key={stepUsd}
            size="sm"
            {...actionButtonLookOf({
              verb: 'raise budget',
              variant: index === 0 ? 'primary' : 'secondary',
            })}
            disabled={isBusy}
            onClick={() => void raise({ usd: raisedCapTotalOf({ capUsd: capUsd, stepUsd }) })}
          >
            {stepLabelOf({ stepUsd })}
          </Button>
        ))}
      </div>
      <form
        aria-label="Set the budget"
        onSubmit={(event) => submit({ event })}
        className="flex items-center gap-tight"
      >
        <Input
          type="text"
          inputMode="decimal"
          aria-label={INPUT_LABEL}
          placeholder={INPUT_LABEL}
          value={draft}
          aria-invalid={isInvalid}
          disabled={isBusy}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          type="submit"
          size="sm"
          {...actionButtonLookOf({ verb: 'set budget', variant: 'secondary' })}
          disabled={!canSet}
        >
          Set budget
        </Button>
      </form>
      {message === null ? null : (
        <p role="alert" className="text-meta text-danger">
          {message}
        </p>
      )}
    </div>
  );
};
