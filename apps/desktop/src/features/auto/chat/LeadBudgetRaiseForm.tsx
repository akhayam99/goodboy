import { useState, type FormEvent } from 'react';
import { Button, FieldError, formatUsd, Input } from '@goodboy/ui';
import type { AutoTreeId, SessionId } from '@goodboy/types';
import { usePressed } from '../../../shared/hooks/usePressed';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { parseSpendLimit } from '../../../shared/utils/spendLimit/parseSpendLimit';
import { spendLimitDoubtOf } from '../../../shared/utils/spendLimit/spendLimitDoubtOf';
import { useLeadBudgetRaise } from './hooks/useLeadBudgetRaise';
import { raisedCapTotalOf } from './raisedCapTotalOf';

type Props = {
  readonly treeId: AutoTreeId;
  readonly capUsd: number;
  readonly stepsUsd: ReadonlyArray<number>;
  readonly sessionId: SessionId;
  readonly onRaised: () => void;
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
const CUSTOM_KEY = 'custom';

type CentsParams = {
  readonly usd: number;
};

const centsOf = ({ usd }: CentsParams): number => Math.round(usd * 100) / 100;

const stepLabelOf = ({ stepUsd }: StepLabelParams): string =>
  `Raise budget by ${formatUsd(stepUsd)}`;

export const LeadBudgetRaiseForm = ({ treeId, capUsd, stepsUsd, sessionId, onRaised }: Props) => {
  const { error, raise: raiseTo } = useLeadBudgetRaise({ sessionId, treeId, capUsd });
  const [draft, setDraft] = useState('');
  const pressed = usePressed();
  const isBusy = pressed.pressedKey !== null;
  const parsedRaw = parseSpendLimit({ draft });
  const parsed = parsedRaw === null ? null : centsOf({ usd: parsedRaw });
  const isInvalid = draft.trim() !== '' && (parsed === null || parsed <= capUsd);
  const canSet = parsed !== null && parsed > capUsd && !isBusy;

  const raise = async ({ usd }: RaiseParams): Promise<void> => {
    if (!(await raiseTo({ usd }))) {
      return;
    }
    setDraft('');
    onRaised();
  };

  const submit = ({ event }: SubmitParams): void => {
    event.preventDefault();
    if (parsed !== null && canSet) {
      void pressed.press({ key: CUSTOM_KEY, task: () => raise({ usd: parsed }) });
    }
  };

  const message = isInvalid
    ? (spendLimitDoubtOf({ draft }) ?? `Enter an amount over ${formatUsd(capUsd)}.`)
    : error;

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
            isBusy={pressed.pressedKey === `step-${stepUsd}`}
            onClick={() =>
              void pressed.press({
                key: `step-${stepUsd}`,
                task: () => raise({ usd: raisedCapTotalOf({ capUsd: capUsd, stepUsd }) }),
              })
            }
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
          isBusy={pressed.pressedKey === CUSTOM_KEY}
        >
          Set budget
        </Button>
      </form>
      <FieldError id={`lead-budget-error-${treeId}`} error={message} />
    </div>
  );
};
