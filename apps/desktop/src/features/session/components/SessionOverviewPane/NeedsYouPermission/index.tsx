import { Button, Tooltip } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { StillPress } from '../../../../../shared/components/StillPress';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { useRequestReading } from '../../../../permissions/commandReading';
import type { OpenPermissionAsk } from '../../../../permissions/openPermissionAsksOf';
import { usePermissionAsk } from '../../../../permissions/permissionAsk';
import { CommandToAllow } from '../../../../permissions/permissionSurfaces';
import type { NeedLook } from '../../MoveCard/needLook';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly ask: OpenPermissionAsk;
  readonly isPrimary: boolean;
  readonly look?: NeedLook;
};

const ALLOW = 'Allow';

const DENY = 'Deny';

const PERMISSION = 'Permission';

export const NeedsYouPermission = ({ sessionId, agentId, ask, isPrimary, look = 'row' }: Props) => {
  const reading = useRequestReading({ item: ask, sessionId, agentId });
  const permission = usePermissionAsk({
    item: ask,
    sessionId,
    agentId,
    isWhole: reading.isWhole,
    isSettling: reading.isSettling,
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
      disabled={permission.isAllowHeld || !permission.canAct}
      isBusy={permission.pending === 'allow'}
      onClick={permission.allow}
    >
      {permission.allowLabel}
    </Button>
  );
  const note = permission.allowRefusal ?? reading.note;
  return (
    <StillPress>
      <NeedsYouTile
        look={look}
        moveId={`permission:${ask.toolUseId}`}
        sentKey={null}
        isPrimary={isPrimary}
        title={permission.title}
        meta={look === 'open' ? '' : PERMISSION}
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
                <Tooltip content={permission.allowLabel} shortcut="list.open">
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
    </StillPress>
  );
};
