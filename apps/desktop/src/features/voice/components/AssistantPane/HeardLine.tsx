import { Button, Notice } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { useRetryUnloadedPhrase } from '../../hooks/useRetryUnloadedPhrase';
import { unloadedTextOf } from '../../unloadedTextOf';
import { NOT_UNDERSTOOD } from '../../historyOutcomeOf';
import { NOT_FOR_ASSISTANT } from '../../notForAssistantLine';
import { UNHEARD_LINE } from '../../unheardLine';
import { MissChoices } from './MissChoices';

const RETRY = 'Retry';

type Props = {
  readonly ports: VoicePorts;
};

export const HeardLine = ({ ports }: Props) => {
  const heardId = useAppStore((state) => state.voiceHeard?.id ?? '');
  const nearest = useAppStore((state) => state.voiceHeard?.nearest ?? null);
  const verdict = useAppStore((state) => state.voiceHeard?.verdict ?? 'idle');
  const said = useAppStore((state) => state.voiceHeard?.said ?? '');
  const error = useAppStore((state) => state.voiceHeard?.error ?? null);
  const question = useAppStore((state) => state.voiceHeard?.question ?? null);
  const hasTurn = useAppStore((state) => state.voiceTurns[heardId] !== undefined);
  const retryUnloaded = useRetryUnloadedPhrase();
  if (verdict === 'unloaded') {
    return (
      <Notice
        tone="danger"
        placement="inline"
        role="alert"
        title={unloadedTextOf({ said })}
        actions={
          <Button
            variant="quiet"
            size="sm"
            intent={actionIntentOf({ verb: RETRY })}
            aria-label={NAMES.retryVoiceCommand}
            onClick={() => retryUnloaded({ heardId })}
          >
            {RETRY}
          </Button>
        }
      />
    );
  }
  if (verdict === 'notUnderstood') {
    return (
      <div className="flex min-w-0 flex-col gap-tight">
        <p role="status" className="text-ui text-muted-foreground">
          {question === null ? `“${said}”: ${NOT_UNDERSTOOD}.` : `“${said}”: ${question}`}
        </p>
        {nearest === null ? null : (
          <MissChoices heardId={heardId} said={said} nearest={nearest} ports={ports} />
        )}
      </div>
    );
  }
  if (verdict === 'notForMe') {
    return (
      <p role="status" className="text-ui text-muted-foreground">
        {`“${said}”: ${NOT_FOR_ASSISTANT}`}
      </p>
    );
  }
  if (verdict === 'unheard') {
    return (
      <p role="status" className="text-ui text-muted-foreground">
        {UNHEARD_LINE}
      </p>
    );
  }
  if (verdict === 'failed' && error !== null && !hasTurn) {
    return <Notice tone="danger" placement="inline" role="alert" title={error} />;
  }
  return null;
};
