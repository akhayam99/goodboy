import type { WorkspaceId } from '@goodboy/types';
import type { VoicePorts } from '../../commands/voicePorts';
import { useAppStore } from '../../../store';
import { latestTurnIdOf } from '../latestTurnIdOf';
import type { ConsentRead } from './consentReads';
import { noReaderLineOf } from './noReaderLineOf';
import { PrivateReadProviders } from './PrivateReadProviders';
import { PrivateReadRow } from './PrivateReadRow';
import { usePrivateRead } from '../hooks/usePrivateRead';

type Props = {
  readonly read: ConsentRead;
  readonly turnId: string;
  readonly workspaceId: WorkspaceId | null;
  readonly isAboutProviders: boolean;
  readonly ports: VoicePorts;
};

export const ConsentItem = ({ read, turnId, workspaceId, isAboutProviders, ports }: Props) => {
  const view = usePrivateRead({ read, workspaceId });
  const hasStep = useAppStore(
    (state) =>
      latestTurnIdOf({ state }) === turnId && (state.voiceTurns[turnId]?.steps.length ?? 0) > 0,
  );
  const again =
    hasStep && view.isOn && view.ask.kind === 'none' ? (
      <p className="text-prose text-foreground">{read.consent.again}</p>
    ) : null;
  const askAgain = (): void => {
    void useAppStore.getState().answerAfterConsent({ turnId, ports });
  };
  if (view.ask.kind === 'providers') {
    return (
      <PrivateReadProviders providers={view.ask.providers} view={view} onAnswered={askAgain} />
    );
  }
  if (view.ask.kind === 'refused') {
    return <p className="text-prose text-foreground">{noReaderLineOf({ reads: [read.id] })}</p>;
  }
  if (isAboutProviders && view.ask.kind === 'none') {
    return again;
  }
  return (
    <div className="flex min-w-0 flex-col gap-default">
      <div className="min-w-0 rounded-lg border border-border bg-subtle p-default">
        <PrivateReadRow read={read} view={view} onTurnedOn={askAgain} />
      </div>
      {again}
    </div>
  );
};
