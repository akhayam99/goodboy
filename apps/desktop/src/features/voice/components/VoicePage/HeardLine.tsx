import { Notice } from '@goodboy/ui';
import type { VoicePorts } from '../../../commands/voicePorts';
import { useAppStore } from '../../../../store';
import { NOT_UNDERSTOOD } from '../../historyOutcomeOf';
import { UNHEARD_LINE } from '../../unheardLine';
import { MissChoices } from './MissChoices';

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
  if (verdict === 'unheard') {
    return (
      <p role="status" className="text-ui text-muted-foreground">
        {UNHEARD_LINE}
      </p>
    );
  }
  if (verdict === 'failed' && error !== null) {
    return <Notice tone="danger" placement="inline" role="alert" title={error} />;
  }
  return null;
};
