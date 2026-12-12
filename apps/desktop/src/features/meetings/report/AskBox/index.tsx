import { useState } from 'react';
import { Button, FieldError } from '@goodboy/ui';
import { HintChips } from '../../../../shared/components/HintChips';
import { ModelControlChip } from '../../../../shared/components/ModelControlChip';
import { PromptField } from '../../../../shared/components/PromptField';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { hintWithChip } from '../../../../shared/utils/hintWithChip';
import { REPORT_HINT_LIMIT } from '../../../../shared/utils/REPORT_HINT_CHIPS';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import type { PrepareReportView } from '../../hooks/usePrepareReport';
import { REPORT_COPY } from '../reportCopy';

type Props = {
  readonly prepare: PrepareReportView;
  readonly isQuiet?: boolean;
  readonly onWritten?: () => void;
};

export const AskBox = ({ prepare, isQuiet = false, onWritten }: Props) => {
  const [ask, setAsk] = useState('');
  const { pendingKeys, run } = usePendingAction();
  const isFailed = prepare.hasWriteFailed && !prepare.isBusy;
  const write = (): void => {
    const typed = ask;
    void prepare.prepare({ hint: typed.trim() }).then((isWritten) => {
      if (!isWritten) {
        return;
      }
      setAsk((current) => (current === typed ? '' : current));
      onWritten?.();
    });
  };
  return (
    <div data-report-ask="" className="flex min-w-0 flex-col gap-default">
      <PromptField
        kind="document"
        label={REPORT_COPY.askLabel}
        value={ask}
        maxLength={REPORT_HINT_LIMIT}
        placeholder={REPORT_COPY.askPlaceholder}
        minRows={3}
        maxRows={8}
        isSubmitBlocked={prepare.isBusy || prepare.words === 0}
        onChange={setAsk}
        onSubmit={write}
        suggestion={
          <div className="px-3 pb-2">
            <HintChips
              chips={REPORT_COPY.askExamples}
              onPick={(chip) =>
                setAsk((was) => hintWithChip({ hint: was, chip }).slice(0, REPORT_HINT_LIMIT))
              }
            />
          </div>
        }
        model={
          <ModelControlChip
            connectedProviders={prepare.connectedProviders}
            effective={prepare.effective}
            suggestion={prepare.suggestion}
            suggestionLabel={null}
            ariaLabel="Agent"
            isOverridden={prepare.isPinned}
            isDisabled={prepare.isBusy}
            onChange={(route) => prepare.pick({ route })}
          />
        }
        actions={
          prepare.isBusy ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                intent={actionIntentOf({ verb: 'Stop' })}
                disabled={pendingKeys.has('stop')}
                onClick={() =>
                  void run({
                    key: 'stop',
                    failureTitle: "Couldn't stop the report",
                    task: prepare.stop,
                  })
                }
              >
                {REPORT_COPY.stopLabel}
              </Button>
              <Button
                size="sm"
                variant="primary"
                isBusy
                busyLabel={REPORT_COPY.writingLabel}
                disabled
              >
                {REPORT_COPY.writeLabel}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              variant={isQuiet ? 'secondary' : 'primary'}
              disabled={prepare.words === 0}
              onClick={write}
            >
              {isFailed ? REPORT_COPY.retryLabel : REPORT_COPY.writeLabel}
            </Button>
          )
        }
      />
      <FieldError
        id="report-problem"
        error={
          isFailed ? (
            <span className="line-clamp-3 whitespace-pre-wrap break-words">{prepare.problem}</span>
          ) : null
        }
      />
    </div>
  );
};
