import { useEffect, useRef, type ReactNode } from 'react';
import { DrawerFrame, cn, PANE_RHYTHM, appScrollIntoView } from '@goodboy/ui';
import type { AgentId, SessionId } from '@goodboy/types';
import { releaseFollowAt } from '../../releaseFollowAt';
import { useAppStore, useTranscript } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { selectOpenDrawer } from '../../../../store/slices/drawer/selectOpenDrawer';
import { classifyAgent } from '../../../session/agent-kind';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ChatView } from '../ChatView';
import { TRANSCRIPT_DRAWER_COPY } from './transcriptDrawerCopy';
import { DrawerTabs } from './DrawerTabs';
import { useDrawerTabs } from './useDrawerTabs';
import { useRevealToolCall } from './useRevealToolCall';

type Props = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly lead?: ReactNode;
  readonly isLeadPreferred?: boolean;
  readonly leadAlertCount?: number;
  readonly briefLabel?: string;
  readonly onClose: () => void;
};

export const AgentTranscriptDrawer = ({
  sessionId,
  agentId,
  lead = null,
  isLeadPreferred = false,
  leadAlertCount = 0,
  briefLabel,
  onClose,
}: Props) => {
  const session = useAppStore((s) => sessionById(s.sessions, sessionId) ?? null);
  const agent = useAppStore(
    (s) => (s.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId) ?? null,
  );
  const isActive = useAppStore((s) => s.currentSessionId === sessionId);
  const turn = useAppStore((s) => {
    const drawer = selectOpenDrawer(s);
    return drawer?.kind === 'transcript' && drawer.payload.agentId === agentId
      ? (drawer.payload.turn ?? null)
      : null;
  });
  const toolUseId = useAppStore((s) => {
    const drawer = selectOpenDrawer(s);
    return drawer?.kind === 'transcript' && drawer.payload.agentId === agentId
      ? (drawer.payload.toolUseId ?? null)
      : null;
  });
  const request = useAppStore((s) => {
    const drawer = selectOpenDrawer(s);
    return drawer?.kind === 'transcript' && drawer.payload.agentId === agentId
      ? drawer.payload
      : null;
  });
  const bodyRef = useRef<HTMLDivElement>(null);
  useRevealToolCall({ bodyRef, toolUseId, request });
  const transcriptCount = useTranscript(agentId).length;
  const { tab, pickTab, hasLeadDot, hasTranscriptDot } = useDrawerTabs({
    isLeadPreferred,
    leadAlertCount,
    transcriptCount,
  });
  const hasTabs = lead !== null && session !== null && agent !== null;
  const isTranscriptShown = !hasTabs || tab === 'transcript';

  useEffect(() => {
    if (turn === null) {
      return;
    }
    const heading = bodyRef.current?.querySelector(`[data-turn-heading="${turn}"]`);
    releaseFollowAt({ element: heading });
    appScrollIntoView({
      element: heading,
      behavior: 'smooth',
      block: 'start',
    });
  }, [turn, request]);

  const isResolver = agent !== null && classifyAgent({ agent, override: null }) === 'resolver';

  const tabs = hasTabs ? (
    <DrawerTabs
      tab={tab}
      onPick={pickTab}
      hasLeadDot={hasLeadDot}
      hasTranscriptDot={hasTranscriptDot}
    />
  ) : undefined;

  const tabPanelLabel = !hasTabs
    ? undefined
    : tab === 'lead'
      ? TRANSCRIPT_DRAWER_COPY.leadTab
      : TRANSCRIPT_DRAWER_COPY.transcriptTab;

  const transcript = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {session === null || agent === null ? null : (
        <ChatView
          session={session}
          agentId={agentId}
          isActive={isActive}
          topInset="tight"
          hasComposer={false}
          mode={isResolver ? 'record' : 'steps'}
          briefLabel={isResolver ? briefLabel : undefined}
        />
      )}
    </div>
  );

  return (
    <DrawerFrame
      title={TRANSCRIPT_DRAWER_COPY.title}
      icon={CONCEPT_ICONS.agents}
      onClose={onClose}
      scroll="self"
      toolbar={tabs}
    >
      {session === null || agent === null ? (
        <p className={cn('text-meta text-muted-foreground', PANE_RHYTHM.body)}>
          {TRANSCRIPT_DRAWER_COPY.gone}
        </p>
      ) : (
        <div
          ref={bodyRef}
          role={hasTabs ? 'tabpanel' : undefined}
          aria-label={tabPanelLabel}
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          {isTranscriptShown ? transcript : lead}
        </div>
      )}
    </DrawerFrame>
  );
};
