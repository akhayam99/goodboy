import { useState } from 'react';
import { Button } from '@goodboy/ui';
import { HintChips } from '../../../../shared/components/HintChips';
import { ModelControlChip } from '../../../../shared/components/ModelControlChip';
import { PromptField } from '../../../../shared/components/PromptField';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { hintWithChip } from '../../../../shared/utils/hintWithChip';
import { REPORT_HINT_LIMIT } from '../../../../shared/utils/REPORT_HINT_CHIPS';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import { prepareReportDisclosureOf } from '../../copy/prepareReportDisclosureOf';
import type { PrepareReportView } from '../../hooks/usePrepareReport';
import { REPORT_COPY } from '../reportCopy';

type Props = {
  readonly prepare: PrepareReportView;
};

export const AskBox = ({ prepare }: Props) => {
  const [ask, setAsk] = useState('');
  const { pendingKeys, run } = usePendingAction();
  const write = (): void => {
    const typed = ask;
    void prepare.prepare({ hint: typed.trim() }).then((isWritten) => {
      if (isWritten) {
        setAsk((current) => (current === typed ? '' : current));
      }
    });
  };
  return (
    <div data-report-ask="" className="flex min-w-0 flex-col gap-tight">
      <PromptField
        kind="document"
        label={REPORT_COPY.askLabel}
        variant="bare"
        value={ask}
        maxLength={REPORT_HINT_LIMIT}
        placeholder={REPORT_COPY.askPlaceholder}
        minRows={2}
        maxRows={6}
        onChange={setAsk}
      />
      <HintChips
        chips={REPORT_COPY.askExamples}
        onPick={(chip) =>
          setAsk((was) => hintWithChip({ hint: was, chip }).slice(0, REPORT_HINT_LIMIT))
        }
      />
      <p className="text-meta text-muted-foreground">
        {`${REPORT_COPY.nothingSentLine} ${prepareReportDisclosureOf({
          words: prepare.words,
          providerLabel: PROVIDER_LABEL[prepare.effective.provider],
        })}`}
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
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
        <span className="flex-1" />
        {prepare.isBusy ? (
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
          <>
            {prepare.canUndo ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={pendingKeys.has('undo')}
                onClick={() =>
                  void run({
                    key: 'undo',
                    failureTitle: REPORT_COPY.undoFailedLabel,
                    task: prepare.undo,
                  })
                }
              >
                {REPORT_COPY.undoLabel}
              </Button>
            ) : null}
            <Button size="sm" variant="primary" disabled={prepare.words === 0} onClick={write}>
              {REPORT_COPY.writeLabel}
            </Button>
          </>
        )}
      </div>
    </div>
  );
};
