import { useState } from 'react';
import { Button, ScrollFade, Tooltip } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { joinFacts } from '../../../../../shared/utils/joinFacts';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { permissionSubjectOf } from '../../../../permissions/permissionSubjectOf';
import type { OpenPermissionAsk } from '../../../../permissions/openPermissionAsksOf';
import { formatRequestInput } from '../../../../permissions/formatRequestInput';
import { usePermissionAsk } from '../../../../permissions/permissionAsk';
import type { NeedLook } from '../../MoveCard/needLook';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly ask: OpenPermissionAsk;
  readonly isPrimary: boolean;
  readonly look?: NeedLook;
};

const ALLOW = 'Allow and continue';

const PERMISSION = 'Permission';

const SHOW = 'Show full request';

const HIDE = 'Hide full request';

export const NeedsYouPermission = ({ sessionId, agentId, ask, isPrimary, look = 'row' }: Props) => {
  const permission = usePermissionAsk({
    item: ask,
    sessionId,
    agentId,
    isDocked: false,
    onAnswered: () => undefined,
  });
  const [isOpen, setIsOpen] = useState(false);
  const full = formatRequestInput({ input: ask.input });
  const verbLook = actionButtonLookOf({ verb: ALLOW, variant: isPrimary ? 'primary' : 'quiet' });
  const allow = (
    <Button
      size="sm"
      variant={verbLook.variant}
      intent={verbLook.intent}
      isFlush={!isPrimary}
      data-move-verb=""
      className="shrink-0"
      disabled={permission.isBusy || !permission.canAct}
      isBusy={permission.pending === 'allow'}
      onClick={permission.allow}
    >
      {ALLOW}
    </Button>
  );
  return (
    <NeedsYouTile
      look={look}
      moveId={`permission:${ask.toolUseId}`}
      sentKey={null}
      isPrimary={isPrimary}
      title={permission.title}
      meta={joinFacts({
        facts: [PERMISSION, permissionSubjectOf({ toolName: ask.toolName, input: ask.input })],
      })}
      actions={
        !permission.canAllow ? null : isPrimary ? (
          <Tooltip content={ALLOW} shortcut="list.open">
            {allow}
          </Tooltip>
        ) : (
          allow
        )
      }
      below={
        full === null ? null : (
          <div className="flex min-w-0 flex-col gap-1">
            {permission.allowRefusal === null ? null : (
              <p className="text-meta text-muted-foreground">{permission.allowRefusal}</p>
            )}
            <Button
              size="sm"
              variant="quiet"
              isFlush
              className="self-start"
              aria-expanded={isOpen}
              onClick={() => setIsOpen((isShown) => !isShown)}
            >
              {isOpen ? HIDE : SHOW}
            </Button>
            {isOpen ? (
              <ScrollFade
                className="max-h-40 min-w-0 rounded-sm bg-nested"
                viewportClassName="max-h-40"
              >
                <pre className="min-w-0 p-2 text-meta whitespace-pre-wrap text-muted-foreground">
                  {full}
                </pre>
              </ScrollFade>
            ) : null}
          </div>
        )
      }
    />
  );
};
