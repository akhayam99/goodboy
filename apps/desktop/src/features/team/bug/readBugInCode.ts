import { brandId, type ProviderRunId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { baseNameOf } from '../../../shared/utils/nativePath/baseNameOf';
import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamThreadParams } from '../../../store/slices/team/types';
import { withinLimit } from '../../commands/answers/withinLimit';
import type { ChatRouting } from '../../conversation/chatRouting';
import { askCodeOnce, type CodeRead } from '../../mail/work/askCodeOnce';
import { NOT_TOLD } from '../../mail/work/NOT_TOLD';
import { sumSpendOf } from '../../mail/work/sumSpendOf';
import { activeChatBackend } from '../../workspace-chat/activeChatBackend';
import { codeSourcesOf } from '../work/codeSourcesOf';
import type { TeamChatTurn } from '../work/teamChatTypes';
import { withLookSources } from '../work/withLookSources';
import { BUG_LOOK_LIMITS } from './BUG_LOOK_LIMITS';
import { bugFindingOf } from './bugFindingOf';
import { bugLookPromptOf } from './bugLookPromptOf';
import type { BugFinding, ToldFinding } from './bugLookTypes';
import { bugPlacesOf } from './bugPlacesOf';
import { bugTextOf } from './bugTextOf';
import { bugWithoutPathsOf } from './bugWithoutPathsOf';
import { changeLookTurn } from './changeLookTurn';
import { isThreadBusy } from './isThreadBusy';
import { offerLook } from './offerLook';
import { STARTING } from './STARTING';
import { tellLookOver } from './tellLookOver';

type Params = TeamThreadParams & {
  readonly turnId: string;
  readonly routing?: ChatRouting;
};

type FailParams = { readonly message: string };

type PathParams = { readonly path: string };

const CHAT_TITLE = 'Look into a thread';
const LAST_CHANGES = 'Reading who changed it last';
const NO_LINES: Pick<BugFinding, 'places' | 'branches'> = { places: [], branches: [] };
const TOO_LONG = 'The agent found no cause in ten minutes. Try again.';
const NO_ANSWER = 'The agent gave no answer that can be used. Try again.';

export const readBugInCode = async ({ turnId, routing, ...chat }: Params): Promise<void> => {
  const { workspaceId } = chat;
  const key = teamThreadKeyOf(chat);
  const place = { ...chat, turnId };
  const turns = useAppStore.getState().teamChats[key] ?? [];
  const turn = turns.find(({ id }) => id === turnId);
  const look = turn?.look ?? null;
  if (turn === undefined || look === null || look.account === null) {
    return;
  }
  const isReading = look.stage === 'checking' && turn.status === 'running';
  if (isReading || isThreadBusy({ turns, besides: turnId })) {
    return;
  }
  const { account } = look;
  const runId = brandId<ProviderRunId>({ value: crypto.randomUUID() });
  const startedAt = turn.status === 'running' ? look.startedAt : Date.now();
  const tookOf = (): number => look.tookMs + Date.now() - startedAt;
  const turnNow = (): TeamChatTurn | undefined =>
    useAppStore
      .getState()
      .teamChats[key]?.find((one) => one.id === turnId && one.look?.runId === runId);
  const isWanted = (): boolean => turnNow() !== undefined;
  const paths = new Set<string>();
  const sourcesNow = (): TeamChatTurn['sources'] =>
    withLookSources({
      sources: turn.sources,
      added: paths.size === 0 ? [] : codeSourcesOf({ workspaceId, paths: [...paths] }),
    });
  const noteRead = ({ path }: PathParams): void => {
    paths.add(path);
    if (isWanted()) {
      const reading = `Reading ${baseNameOf({ path })}`;
      changeLookTurn({ ...place, change: { reading, sources: sourcesNow() } });
    }
  };
  const fail = ({ message }: FailParams): void => {
    if (!isWanted()) {
      return;
    }
    changeLookTurn({
      ...place,
      change: { status: 'failed', error: message },
      look: { stage: 'checking', runId: null, tookMs: tookOf() },
    });
    void tellLookOver({ ...place, end: 'failed' });
  };
  let isOver = false;
  const end = (): void => {
    if (isOver) {
      return;
    }
    isOver = true;
    void activeChatBackend.cancelTurn({ runId }).catch((error: unknown) => {
      console.warn(`bug look cancel failed: ${formatError(error)}`);
    });
  };
  changeLookTurn({
    ...place,
    change: {
      status: 'running',
      runId: null,
      reading: STARTING,
      answer: null,
      error: null,
      spend: sumSpendOf({ spends: [turn.spend, NOT_TOLD] }),
    },
    look: {
      stage: 'checking',
      runId,
      hold: routing === undefined ? 'not-asked' : 'held',
      startedAt,
      finding: null,
    },
  });
  const stopWatching = useAppStore.subscribe(() => {
    if (!isWanted()) {
      end();
    }
  });
  try {
    const inTime: Array<CodeRead<ToldFinding>> = [];
    await withinLimit({
      read: askCodeOnce({
        workspaceId,
        runId,
        title: CHAT_TITLE,
        prompt: bugLookPromptOf({ account }),
        findingOf: bugFindingOf,
        onPath: noteRead,
        isWanted: () => !isOver && isWanted(),
        ...(routing !== undefined && { routing, isConfinedOnly: true }),
      }).then((read) => inTime.push(read)),
      limitMs: BUG_LOOK_LIMITS.codeMs,
    });
    const [code] = inTime;
    if (code === undefined) {
      end();
      fail({ message: TOO_LONG });
      return;
    }
    isOver = true;
    if (!isWanted()) {
      return;
    }
    if (code.isUnconfined === true) {
      changeLookTurn({ ...place, change: { spend: turn.spend } });
      offerLook({ ...place, hold: 'none-held', tookMs: tookOf() });
      return;
    }
    const spend = sumSpendOf({ spends: [turn.spend, code.spend] });
    if (code.found === null) {
      changeLookTurn({ ...place, change: { spend } });
      fail({ message: NO_ANSWER });
      return;
    }
    const projects = useAppStore
      .getState()
      .projects.filter(
        (project) => project.workspaceId === workspaceId && project.disconnectedAt === undefined,
      );
    const told = bugWithoutPathsOf({ finding: code.found, projects });
    changeLookTurn({ ...place, change: { reading: LAST_CHANGES, spend } });
    const { places, branches } = await bugPlacesOf({
      workspaceId,
      projects,
      places: told.places,
      opened: [...paths],
    }).catch((error: unknown) => {
      console.warn(`bug look lines not read: ${formatError(error)}`);
      return NO_LINES;
    });
    const isShown = told.sure !== 'sure' || places.some(({ line }) => line !== null);
    const finding = { ...told, places, branches, sure: isShown ? told.sure : 'likely' } as const;
    if (!isWanted()) {
      return;
    }
    changeLookTurn({
      ...place,
      change: {
        status: 'done',
        answer: bugTextOf({ finding }),
        sources: sourcesNow(),
        readers: [
          ...turn.readers.filter(({ providerId }) => providerId !== code.readBy?.providerId),
          ...(code.readBy === null ? [] : [code.readBy]),
        ],
        spend,
      },
      look: { stage: 'done', runId: null, finding, tookMs: tookOf() },
    });
    void tellLookOver({ ...place, end: 'ready' });
  } catch (error) {
    isOver = true;
    fail({ message: formatError(error) });
  } finally {
    stopWatching();
  }
};
