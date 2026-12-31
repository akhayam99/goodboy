import { useContext, useState, type ReactNode } from 'react';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { ICON_SIZE, InteractiveRow, cn, prefersReducedMotion } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { NAMES } from '../../../shared/utils/names';
import { ObjectMenuArea } from '../../actions/ObjectMenuArea';
import { agentKindPalette } from '../../session/agent-kind';
import { WorkTimeContext } from '../../workTreeModel/workTimeSource';
import { useAgentBrowser } from '../hooks/useAgentBrowser';
import { delegationClosedOf } from '../delegationClosedOf';
import { delegationSentenceOf } from '../delegationSentenceOf';
import { displayPlacesOf } from '../displayPlacesOf';
import { addressLabelOf } from '../graph/addressLabelOf';
import { AgentAsks } from './AgentAsks';
import { agentCardOf } from './agentCardOf';
import { agentNewsOf } from './agentNewsOf';
import { agentRingOf } from './agentRingOf';
import { agentRowFactLinesOf } from './agentRowFactLinesOf';
import { AgentRowBelow } from './AgentRowBelow';
import { AgentRowFrame } from './AgentRowFrame';
import { AgentRowHead } from './AgentRowHead';
import { AgentRowNews } from './AgentRowNews';
import { AgentRowNode } from './AgentRowNode';
import { agentRowStateOf, type AgentRowState } from './agentRowStateOf';
import { agentRunFractionOf } from './agentRunFractionOf';
import { AgentsCardModel } from './AgentsCardModel';
import type { AgentTry } from './agentTriesOf';
import type { ArtifactLinkModel } from './artifactLinksOf';
import type { DelegationCardModel } from './delegationCardOf';
import { DelegationClock } from './DelegationClock';
import { useAgentLive } from './hooks/useAgentLive';
import { useAgentRetry } from './hooks/useAgentRetry';
import { useBrowserStop } from './hooks/useBrowserStop';
import { useRowAsks } from './hooks/useRowAsks';
import { leadCard } from './leadCard';
import { shortPathsOf } from './shortPathsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly name: string;
  readonly number?: string | null;
  readonly revision: string | null;
  readonly isNotOk: boolean;
  readonly handoff?: string | null;
  readonly waitText: string;
  readonly moreWork?: string | null;
  readonly project?: string | null;
  readonly tries?: ReadonlyArray<AgentTry>;
  readonly estimateKey: EstimateKey | null;
  readonly artifacts: ReadonlyArray<ArtifactLinkModel>;
  readonly isAskOwner?: boolean;
  readonly isEntering?: boolean;
  readonly isSettling?: boolean;
  readonly children?: ReactNode;
  readonly onOpen: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

type ShownParams = {
  readonly card: DelegationCardModel;
  readonly isNotOk: boolean;
};

const NO_TRIES: ReadonlyArray<AgentTry> = [];

const shownStateOf = ({ card, isNotOk }: ShownParams): AgentRowState => {
  const state = agentRowStateOf({ card });
  return state === 'done' && isNotOk ? 'failed' : state;
};

export const AgentRow = ({
  sessionId,
  rootAgentId,
  delegation,
  card,
  name,
  number = null,
  revision,
  isNotOk,
  handoff = null,
  waitText,
  moreWork = null,
  project = null,
  tries = NO_TRIES,
  estimateKey,
  artifacts,
  isAskOwner = false,
  isEntering = false,
  isSettling = false,
  children = null,
  onOpen,
  onOpenArtifact,
}: Props) => {
  const agentId = card.childAgentId;
  const rowAsks = useRowAsks({ sessionId, agentId, isAskOwner });
  const browser = useAgentBrowser({ sessionId, delegation });
  const isAtSignIn = browser.lend !== null && browser.lend.isAtSignIn;
  const isAsking =
    rowAsks.isAsking || isAtSignIn || (browser.lend !== null && browser.lend.ask !== null);
  const ownState = shownStateOf({ card, isNotOk });
  const state = isAsking ? 'needsYou' : ownState;
  const isRunning = state === 'running';
  const isWaiting = state === 'queued';
  const isHeld = isAsking && ownState === 'running';
  const lines = agentCardOf({ card });
  const source = useContext(WorkTimeContext);
  const [isTryOpen, setIsTryOpen] = useState(() =>
    tries.some((attempt) => attempt.agentId !== null && attempt.agentId === leadCard.read({})),
  );
  const { hiddenTabId, ...live } = useAgentLive({
    sessionId,
    delegation,
    isRunning,
    hasOwnWords: moreWork !== null || revision !== null,
    hasSteps: browser.isShown,
  });
  const retry = useAgentRetry({ sessionId, agentId, rootAgentId, status: card.status.state });
  const stop = useBrowserStop({ sessionId, agentId, isInBrowser: browser.lend !== null });
  const isStoppedByUser = useAppStore(
    (store) =>
      state === 'stopped' &&
      store.sessionPhaseRuns[sessionId]?.find((agent) => agent.id === agentId)?.stoppedBy === 'you',
  );
  const news = isHeld
    ? isAtSignIn
      ? 'Waits for you to sign in'
      : 'Waits for your answer'
    : agentNewsOf({
        card,
        lines,
        state: ownState,
        places: displayPlacesOf({ delegations: [delegation] }),
        revision,
        handoff,
        reason: delegationSentenceOf({ delegation }),
        closed: delegationClosedOf({ delegation }),
        isStoppedByUser,
        moreWork,
        ...live,
      });
  const role = addressLabelOf({ noun: card.roleLabel, number });
  const title = shortPathsOf({ text: name });
  const word = isWaiting
    ? waitText
    : isAsking
      ? NAMES.needsYou
      : (lines.verdict?.word ?? card.status.word);
  const isMoving = !prefersReducedMotion();
  const ring = agentRingOf({
    state,
    fraction: isRunning ? agentRunFractionOf({ agentId, estimateKey, source }) : null,
  });
  const Icon = agentKindPalette({ kind: card.role }).icon;
  return (
    <AgentRowFrame
      mark={
        <AgentRowNode state={state} ring={ring} isSettling={isSettling && isMoving}>
          <Icon size={ICON_SIZE.row} aria-hidden />
        </AgentRowNode>
      }
      dataAttributes={{ 'data-agent-frame': delegation.id }}
      below={
        (isTryOpen && tries.length > 0) || hiddenTabId !== null || browser.isShown ? (
          <AgentRowBelow
            sessionId={sessionId}
            tries={isTryOpen ? tries : NO_TRIES}
            browser={browser}
            hiddenTabId={hiddenTabId}
            onOpen={onOpen}
          />
        ) : null
      }
      asks={
        isAskOwner || children !== null ? (
          <>
            {isAskOwner ? (
              <AgentAsks
                sessionId={sessionId}
                agentId={agentId}
                asks={rowAsks.asks}
                isAnswerShown={card.isOpen}
              />
            ) : null}
            {children}
          </>
        ) : null
      }
      surface={({ content }) => (
        <div
          data-agents-row={delegation.id}
          data-agent-card={agentId}
          data-state={state}
          className={cn(
            'group/agent min-w-0',
            isEntering && isMoving ? 'motion-safe:animate-fade-in' : '',
          )}
        >
          <ObjectMenuArea
            target={{ kind: 'agent', sessionId, agentId }}
            anchorKey={`auto-child:${delegation.id}`}
          >
            <InteractiveRow
              label={`Open ${number === null ? '' : `${role}, `}${name}, ${word}`}
              isSelected={false}
              onOpen={() => onOpen(agentId)}
              radius="lg"
              frameClassName="hover:bg-transparent"
            >
              {content}
            </InteractiveRow>
          </ObjectMenuArea>
        </div>
      )}
    >
      <AgentRowHead
        name={card.roleLabel}
        number={number}
        task={title === card.roleLabel ? '' : title}
        isWaiting={isWaiting}
        model={
          isWaiting ? null : (
            <AgentsCardModel
              sessionId={sessionId}
              card={card}
              className="shrink-0 text-meta text-faint-foreground @max-[480px]/agents:hidden"
            />
          )
        }
        time={
          isWaiting ? (
            waitText
          ) : (
            <DelegationClock
              agentId={agentId}
              isLive={card.status.isLive && !isAsking}
              estimateKey={estimateKey}
            />
          )
        }
      />
      {isWaiting ? null : (
        <AgentRowNews
          news={news}
          project={project}
          facts={agentRowFactLinesOf({ delegation })}
          artifacts={artifacts}
          triesCount={tries.length}
          isTryOpen={isTryOpen}
          retry={retry}
          stop={stop}
          onToggleTries={() => setIsTryOpen((wasOpen) => !wasOpen)}
          onOpenArtifact={onOpenArtifact}
        />
      )}
    </AgentRowFrame>
  );
};
