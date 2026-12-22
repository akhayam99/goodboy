import { useEffect, useState } from 'react';
import { ASSISTANT_NAME } from '../../../../../../features/voice/ASSISTANT_NAME';
import { ConfirmMessage } from '../../../../../../features/voice/components/AssistantPane/ConfirmMessage';
import { useVoicePorts } from '../../../../../../features/voice/hooks/useVoicePorts';
import { WatchCount } from '../../../../../../features/voice/components/Watches/WatchCount';
import { WatchList } from '../../../../../../features/voice/components/Watches/WatchList';
import { WatchTurn } from '../../../../../../features/voice/components/Watches/WatchTurn';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import {
  WATCH_PLAN_ID,
  WATCH_TURN_ID,
  installWatchScene,
  type WatchSceneVariant,
} from './watchSceneSeed';

type Props = {
  readonly variant: WatchSceneVariant;
};

const NOOP = () => undefined;

export const WatchScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const ports = useVoicePorts();

  useEffect(() => {
    seedBoardScene();
    installWatchScene({ variant });
    setIsReady(true);
  }, [variant]);

  if (!isReady) {
    return null;
  }
  return (
    <div className="flex h-full w-full items-start justify-center bg-background p-default">
      <div className="flex w-full max-w-[420px] flex-col gap-default">
        <div className="flex items-center justify-between gap-default">
          <span className="text-ui text-foreground">{ASSISTANT_NAME}</span>
          <WatchCount workspaceId={WORKSPACE_ID} isOpen={variant === 'list'} onToggle={NOOP} />
        </div>
        {variant === 'list' ? (
          <WatchList workspaceId={WORKSPACE_ID} />
        ) : (
          <>
            <WatchTurn id={WATCH_TURN_ID} />
            <ul className="flex flex-col gap-default">
              <ConfirmMessage
                planId={WATCH_PLAN_ID}
                stepIndex={0}
                commandId="pr.merge"
                confirm={{
                  kind: 'confirm',
                  text: 'Merge payments-api #318 with a squash into main',
                  verb: 'Merge #318',
                }}
                ports={ports}
              />
            </ul>
          </>
        )}
      </div>
    </div>
  );
};
