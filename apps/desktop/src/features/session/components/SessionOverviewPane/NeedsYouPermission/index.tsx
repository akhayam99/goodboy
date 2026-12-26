import { Button, Tooltip } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { isCutInput } from '../../../../../store/slices/permissions/isCutInput';
import { useRunPlace } from '../../../../../store/hooks/useRunPlace';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { askTextOf } from '../../../../permissions/commandText/askTextOf';
import { bashNoteOf } from '../../../../permissions/commandText/bashNoteOf';
import { useCommandReading } from '../../../../permissions/commandReading';
import type { OpenPermissionAsk } from '../../../../permissions/openPermissionAsksOf';
import { usePermissionAsk } from '../../../../permissions/permissionAsk';
import { CommandToAllow } from '../../../../permissions/permissionSurfaces';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly ask: OpenPermissionAsk;
  readonly isPrimary: boolean;
};

const ALLOW = 'Allow and continue';

const DENY = 'Deny';

const PERMISSION = 'Permission';

export const NeedsYouPermission = ({ sessionId, agentId, ask, isPrimary }: Props) => {
  const place = useRunPlace({ sessionId, agentId });
  const reading = useCommandReading({
    id: ask.toolUseId,
    text: isCutInput({ input: ask.input })
      ? null
      : askTextOf({ toolName: ask.toolName, input: ask.input }),
    place,
    runNote: bashNoteOf({ toolName: ask.toolName, input: ask.input }),
  });
  const permission = usePermissionAsk({
    item: ask,
    sessionId,
    agentId,
    isDocked: false,
    isWhole: reading.isWhole,
    onAnswered: () => undefined,
  });
  const isLoud = isPrimary && !reading.hasUnseen;
  const variant = isLoud ? 'primary' : reading.hasUnseen ? 'secondary' : 'quiet';
  const isKeyAllowed = isPrimary && reading.isKeyAllowed;
  const allow = (
    <Button
      size="sm"
      {...actionButtonLookOf({ verb: ALLOW, variant })}
      {...(reading.isKeyAllowed && { 'data-move-verb': '' })}
      className="shrink-0"
      disabled={permission.isBusy || !permission.canAct}
      isBusy={permission.pending === 'allow'}
      onClick={permission.allow}
    >
      {ALLOW}
    </Button>
  );
  const note = permission.allowRefusal ?? reading.note;
  return (
    <NeedsYouTile
      moveId={`permission:${ask.toolUseId}`}
      sentKey={null}
      isPrimary={isPrimary}
      title={permission.title}
      meta={PERMISSION}
      actions={null}
      below={
        <div className="flex min-w-0 flex-col gap-tight">
          <CommandToAllow reading={reading} />
          {note === null ? null : <p className="text-meta text-muted-foreground">{note}</p>}
          <div className="flex min-w-0 flex-wrap items-center gap-tight">
            {permission.allowRefusal !== null || reading.showAllLabel === null ? null : (
              <Button
                size="sm"
                {...actionButtonLookOf({
                  verb: reading.showAllLabel,
                  variant: isPrimary ? 'primary' : 'secondary',
                })}
                onClick={reading.showAll}
              >
                {reading.showAllLabel}
              </Button>
            )}
            {!permission.canAllow ? null : isKeyAllowed ? (
              <Tooltip content={ALLOW} shortcut="list.open">
                {allow}
              </Tooltip>
            ) : (
              allow
            )}
            <Button
              size="sm"
              {...actionButtonLookOf({ verb: DENY, variant: 'quiet' })}
              disabled={permission.isBusy || !permission.canAct}
              isBusy={permission.pending === 'deny'}
              onClick={() => permission.deny({ reason: '' })}
            >
              {DENY}
            </Button>
          </div>
        </div>
      }
    />
  );
};
