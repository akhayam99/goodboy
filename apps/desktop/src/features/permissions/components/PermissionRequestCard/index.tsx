import { useState } from 'react';
import { Lock, ShieldCheck } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  Button,
  ConfirmPopover,
  ICON_SIZE,
  MenuTriggerButton,
  tintClasses,
  useDropdown,
} from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { TranscriptShell } from '../../../chat/components/TranscriptShell';
import { AppMenuList } from '../../../actions/AppMenuList';
import { useAgentFiles } from '../../../../shared/hooks/useAgentFiles';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import type { OpenPermissionAsk } from '../../openPermissionAsksOf';
import { bashNoteOf } from '../../commandText/bashNoteOf';
import { askTextOf } from '../../commandText/askTextOf';
import { useCommandReading } from '../../hooks/useCommandReading';
import { CommandToAllow } from '../CommandToAllow';
import { DenyReasonPanel } from './DenyReasonPanel';
import { PermissionDockAsk } from './PermissionDockAsk';
import { ruleAskEntriesOf } from './ruleAskEntriesOf';
import { agentPlace, useAppStore } from '../../../../store';
import { useRunPlace } from '../../../../store/hooks/useRunPlace';
import { isCutInput } from '../../../../store/slices/permissions/isCutInput';
import { useAskerLine } from '../../../../store/hooks/useAskerLine';
import { usePermissionAsk } from '../../hooks/usePermissionAsk';

const warningTint = tintClasses('warning');

type Props = {
  readonly item: OpenPermissionAsk;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
  readonly isDocked?: boolean;
  readonly look?: 'page' | 'row';
  readonly isOtherAgent?: boolean;
};

type OverflowView = 'menu' | 'denyReason';

export const PermissionRequestCard = ({
  item,
  sessionId,
  agentId,
  isDocked = false,
  look = 'page',
  isOtherAgent = false,
}: Props) => {
  const [overflowView, setOverflowView] = useState<OverflowView>('menu');
  const [isConfirmingGlobal, setIsConfirmingGlobal] = useState(false);
  const [denyReason, setDenyReason] = useState('');
  const dropdown = useDropdown({ align: 'end', width: 'w-80', expectedWidth: 320 });
  const { open, close, toggle } = dropdown;
  const denyFiles = useAgentFiles({
    attach: 'files',
    note: 'Files go with your reason',
    isEnabled: open && overflowView === 'denyReason',
  });
  const place = useRunPlace({ sessionId, agentId });
  const reading = useCommandReading({
    id: item.toolUseId,
    text: isCutInput({ input: item.input })
      ? null
      : askTextOf({ toolName: item.toolName, input: item.input }),
    place,
    runNote: bashNoteOf({ toolName: item.toolName, input: item.input }),
  });
  const ask = usePermissionAsk({
    item,
    sessionId,
    agentId,
    isDocked,
    isWhole: reading.isWhole,
    onAnswered: close,
  });

  const askerLine = useAskerLine({ sessionId, agentId });
  const navigate = useAppStore((state) => state.navigate);

  const closeOverflow = () => {
    close();
    setOverflowView('menu');
    setDenyReason('');
    denyFiles.clear();
  };

  const moreActions = (
    <ConfirmPopover
      role="alert"
      icon={<ShieldCheck size={ICON_SIZE.row} aria-hidden />}
      title={`${ask.ruleLabel} in every workspace?`}
      description="Every session in every workspace runs it without asking again."
      confirmLabel="Allow everywhere"
      isBusy={ask.isBusy}
      isOpen={isConfirmingGlobal}
      onConfirm={async () => {
        await ask.alwaysAllow({ scope: 'global' });
        setIsConfirmingGlobal(false);
      }}
      onCancel={() => setIsConfirmingGlobal(false)}
      trigger={() => (
        <AnchoredPopover
          dropdown={dropdown}
          role={overflowView === 'menu' ? undefined : 'dialog'}
          ariaLabel={overflowView === 'menu' ? undefined : 'More permission actions'}
          trigger={
            <MenuTriggerButton
              label="More permission actions"
              isOpen={open}
              size="control"
              disabled={ask.isBusy}
              onClick={toggle}
            >
              <CONCEPT_ICONS.more size={ICON_SIZE.control} aria-hidden />
            </MenuTriggerButton>
          }
        >
          {overflowView === 'menu' && (
            <AppMenuList
              label="More permission actions"
              onClose={closeOverflow}
              entries={[
                ...ruleAskEntriesOf({
                  ask,
                  onAllowEverywhere: () => setIsConfirmingGlobal(true),
                }),
                {
                  kind: 'item',
                  key: 'deny-reason',
                  label: `Deny and tell ${ask.askerNoun ?? 'the agent'} why…`,
                  isDisabled: ask.isBusy,
                  shouldStayOpen: true,
                  onSelect: () => setOverflowView('denyReason'),
                },
              ]}
            />
          )}
          {overflowView === 'denyReason' && (
            <DenyReasonPanel
              reason={denyReason}
              files={denyFiles}
              isBusy={ask.isBusy}
              isDenying={ask.pending === 'deny'}
              onReasonChange={setDenyReason}
              onCancel={closeOverflow}
              onDeny={() => ask.deny({ reason: denyReason, attachments: denyFiles.attachments })}
            />
          )}
        </AnchoredPopover>
      )}
    />
  );

  if (isDocked) {
    return (
      <PermissionDockAsk
        id={`permission:${item.toolUseId}`}
        asker={askerLine}
        question={item.toolName === 'Bash' ? 'Run this command?' : `Use ${item.toolName}?`}
        look={look}
        reading={reading}
        canAct={ask.canAct}
        isBusy={ask.isBusy}
        pending={ask.pending}
        alwaysAllowLabel={ask.canAlwaysAllow ? ask.alwaysAllowLabel : null}
        allowRefusal={ask.allowRefusal}
        openAsker={
          isOtherAgent && sessionId !== null && agentId !== null
            ? () => navigate({ to: agentPlace({ sessionId, agentId }) })
            : null
        }
        moreActions={moreActions}
        onAllow={ask.allow}
        onAlwaysAllow={() => void ask.alwaysAllow({ scope: 'workspace' })}
        onDeny={() => ask.deny({ reason: '' })}
      />
    );
  }

  return (
    <TranscriptShell
      tone="warning"
      variant="boxed"
      emphasis
      className="flex flex-col gap-2 text-meta"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Lock size={ICON_SIZE.control} aria-hidden className={warningTint.icon} />
        <span className="text-heading text-foreground">{ask.title}</span>
        {ask.resolvedLine === null ? null : (
          <span className="ml-auto text-meta text-muted-foreground">{ask.resolvedLine}</span>
        )}
      </div>
      <CommandToAllow reading={reading} />
      {ask.modeLabel !== null && (
        <span className="text-muted-foreground">
          <span className="font-medium text-foreground">{ask.modeLabel}</span> is on
        </span>
      )}
      {ask.canAct && ask.allowRefusal !== null && (
        <span className="text-muted-foreground">{ask.allowRefusal}</span>
      )}
      {ask.canAct && ask.allowRefusal === null && reading.note !== null && (
        <span className="text-muted-foreground">{reading.note}</span>
      )}
      {ask.canAct && (
        <div className="flex flex-wrap items-center gap-2">
          {ask.allowRefusal === null && reading.showAllLabel !== null && (
            <Button size="sm" onClick={reading.showAll}>
              {reading.showAllLabel}
            </Button>
          )}
          {ask.canAllow && (
            <Button
              size="sm"
              variant={reading.hasUnseen ? 'secondary' : 'primary'}
              disabled={ask.isBusy}
              isBusy={ask.pending === 'allow'}
              onClick={ask.allow}
            >
              Allow and continue
            </Button>
          )}
          {ask.canAlwaysAllow && (
            <Button
              variant="secondary"
              size="sm"
              disabled={ask.isBusy}
              isBusy={ask.pending === 'alwaysAllow'}
              onClick={() => void ask.alwaysAllow({ scope: 'workspace' })}
            >
              {ask.alwaysAllowLabel}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            disabled={ask.isBusy}
            isBusy={ask.pending === 'deny'}
            onClick={() => ask.deny({ reason: '' })}
            className="text-danger hover:text-danger"
          >
            Deny
          </Button>
          <span className="ml-auto" />
          {moreActions}
        </div>
      )}
    </TranscriptShell>
  );
};
