import { Button, SelectableRow } from '@goodboy/ui';
import type { NearCommand } from '../../../commands/nearCommand';
import type { VoicePorts } from '../../../commands/voicePorts';
import { askInChat } from '../../../workspace-chat/askInChat';
import { useAppStore } from '../../../../store';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';

type Props = {
  readonly heardId: string;
  readonly said: string;
  readonly nearest: ReadonlyArray<NearCommand>;
  readonly ports: VoicePorts;
};

const ASK_KEY = 'ask-in-chat';

export const MissChoices = ({ heardId, said, nearest, ports }: Props) => {
  const pending = usePendingAction();
  return (
    <div data-voice-miss="" className="flex min-w-0 flex-col gap-tight">
      {nearest.length === 0 ? null : (
        <div role="listbox" aria-label="Nearest commands" className="flex min-w-0 flex-col">
          {nearest.map((near) => (
            <SelectableRow
              key={near.commandId}
              selected={false}
              role="option"
              ariaSelected={false}
              onClick={() =>
                void pending.run({
                  key: near.commandId,
                  failureTitle: "Couldn't run the command",
                  task: () =>
                    useAppStore
                      .getState()
                      .runNearest({ heardId, commandId: near.commandId, ports }),
                })
              }
              className="h-10 min-w-0 items-center gap-tight px-2"
            >
              <span className="min-w-0 truncate text-ui text-foreground">{near.label}</span>
              <span className="min-w-0 truncate text-meta text-muted-foreground">
                “{near.phrase}”
              </span>
            </SelectableRow>
          ))}
        </div>
      )}
      <div className="flex min-w-0 items-center">
        <Button
          variant="quiet"
          size="sm"
          disabled={pending.pendingKeys.has(ASK_KEY)}
          onClick={() =>
            void pending.run({
              key: ASK_KEY,
              failureTitle: "Couldn't start the chat",
              task: () => askInChat({ question: said }),
            })
          }
        >
          Ask in chat
        </Button>
      </div>
    </div>
  );
};
