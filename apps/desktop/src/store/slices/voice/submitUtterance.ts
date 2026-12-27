import { noteQuestion } from './askedAbout/noteQuestion';
import { takeAskedAbout } from './askedAbout/takeAskedAbout';
import type { VoiceHistorySource } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { controlOf } from '../../../features/commands/controlOf';
import { nearestCommandsOf } from '../../../features/commands/nearestCommandsOf';
import { verbConfirmOf } from '../../../features/commands/verbConfirmOf';
import type { VoiceControl } from '../../../features/commands/voiceControl';
import { waitingWordOf } from '../../../features/commands/waitingWordOf';
import { waitingYesOf } from '../../../features/commands/waitingYesOf';
import { homeRouteOf } from '../../../features/home/voice/homeRouteOf';
import { NOT_UNDERSTOOD } from '../../../features/voice/historyOutcomeOf';
import { planHereOf } from '../../../features/voice/planHereOf';
import { turnEntryOf } from '../../../features/voice/turnEntryOf';
import type { WorkspaceId } from '@goodboy/types';
import { openReplyOf } from '../../../features/voice/openReplyOf';
import { refusedChoiceOf } from '../../../features/voice/refusedChoiceOf';
import { withoutCallOf } from '../../../features/voice/withoutCallOf';
import { focusWithRowsOf } from '../../../features/voice/thread/focusWithRowsOf';
import { isMemoryTainted } from '../../../features/voice/thread/isMemoryTainted';
import { isThreadLive } from '../../../features/voice/thread/isThreadLive';
import { textLanguageOf } from '../../../features/voice/thread/textLanguageOf';
import { voiceContextOf } from '../../../features/voice/thread/voiceContextOf';
import { patchHeard } from './patchHeard';
import { REPLACED_BY_NEWER } from './replacedByNewer';
import type {
  CoordinateParams,
  GetFn,
  LoopParams,
  SetFn,
  SubmitUtteranceParams,
  SubmitVerdict,
} from './types';
import type { UtteranceRoute } from './utteranceRoute';
import { writeTurn } from './writeTurn';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly coordinate: (params: LoopParams) => Promise<UtteranceRoute>;
};

type UnplannedParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly heardId: string;
  readonly said: string;
  readonly language: string | null;
  readonly source: VoiceHistorySource;
  readonly workspaceId: WorkspaceId | null;
  readonly outcome: string;
};

const ANSWERS: ReadonlySet<VoiceControl['kind']> = new Set(['confirm', 'pick', 'retry']);

type UnderstandModule = typeof import('./understandUtterance');

const loadUnderstand = (): Promise<UnderstandModule | null> =>
  import('./understandUtterance').catch((error: unknown) => {
    console.warn(`voice engine load failed: ${formatError(error)}`);
    return null;
  });

const writeUnplanned = async ({
  set,
  get,
  heardId,
  said,
  language,
  source,
  workspaceId,
  outcome,
}: UnplannedParams): Promise<void> => {
  const thread = get().voiceThread;
  await writeTurn({
    set,
    get,
    entry: turnEntryOf({
      id: heardId,
      said,
      languages: language === null ? [] : [language],
      source,
      outcome,
      status: 'failed',
      steps: [],
      createdAt: new Date().toISOString(),
      workspaceId,
      threadId: thread !== null && thread.workspaceId === workspaceId ? thread.id : null,
    }),
  });
  set({ voicePlan: null });
};

export const submitUtterance =
  ({ set, get, coordinate }: Deps) =>
  async ({
    text,
    language: heardAs,
    source,
    isPicked = false,
    isOpenMic = false,
    isOverReply = false,
    isLate = false,
    joinsHeardId,
    ports,
  }: SubmitUtteranceParams): Promise<SubmitVerdict> => {
    const heardText = text.trim();
    const written = source === 'voice' ? textLanguageOf({ text: heardText }) : null;
    const language = written ?? heardAs;
    if (heardText === '') {
      return 'empty';
    }
    const joined = joinsHeardId === undefined ? undefined : get().voiceTurns[joinsHeardId];
    const heardId = joined?.id ?? crypto.randomUUID();
    const refused =
      isPicked || isLate ? null : refusedChoiceOf({ text: withoutCallOf({ text: heardText }) });
    const isRefused = refused !== null && (await get().refuseChoice());
    const said = isRefused && refused.rest !== '' ? refused.rest : heardText;
    const asked = withoutCallOf({ text: said });
    if (joined !== undefined) {
      void writeTurn({ set, get, entry: { ...joined, said, items: [], outcome: '' } });
    }
    const workspaceId = ports.readWorkspace();
    set({ voiceListenNote: null, voiceNoticeDismissedKey: `notice:${get().voiceMic}` });
    const before = source === 'voice' ? get().voiceHeard : null;
    const captureId = before?.captureId ?? null;
    get().voiceShowHeard({
      heard: {
        id: heardId,
        captureId,
        said,
        pendingWords: '',
        source,
        language,
        verdict: 'working',
        error: null,
        ...(before?.startedAtMs !== undefined && { startedAtMs: before.startedAtMs }),
      },
    });
    if (isRefused && refused.rest === '') {
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      return 'planned';
    }
    const waiting = planHereOf({ state: get() });
    const controlSaid = waitingWordOf({ text: asked, plan: waiting });
    const control = isPicked
      ? null
      : (controlOf({ text: controlSaid, commands: ports.commands }) ??
        verbConfirmOf({ text: controlSaid, plan: waiting }) ??
        waitingYesOf({ text: controlSaid, plan: waiting, commands: ports.commands }));
    const verdict =
      control === null
        ? 'none'
        : await get().runControl({
            control,
            said: controlSaid,
            spoken: asked,
            isOpenMic,
            isOverReply,
            isLate,
            ports,
          });
    if (verdict !== 'none') {
      const isAnswer = verdict === 'ran' && ANSWERS.has(control?.kind ?? 'undo');
      const answered = waiting !== null && isAnswer ? { answersTurnId: waiting.id } : {};
      patchHeard({ set, heardId, patch: { verdict: 'planned', ...answered } });
      return verdict === 'ran' ? 'planned' : 'notUnderstood';
    }
    if (workspaceId !== null && get().voiceThread?.workspaceId !== workspaceId) {
      await get().loadVoiceThread({ workspaceId });
    }
    const replied = isPicked ? null : openReplyOf({ state: get(), text: asked, now: Date.now() });
    if (replied !== null && isLate) {
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      return 'notUnderstood';
    }
    if (replied !== null) {
      const isPickedNow = await get().pickTurnChoice({ ...replied, source, ports });
      const picked = get().voicePlan;
      patchHeard({
        set,
        heardId,
        patch: {
          verdict: 'planned',
          ...(isPickedNow && picked !== null ? { answersTurnId: picked.id } : {}),
        },
      });
      return isPickedNow ? 'planned' : 'notUnderstood';
    }
    const atHome =
      source === 'voice' && !isPicked && !isLate
        ? homeRouteOf({ state: get(), text: asked })
        : null;
    const understand = atHome === null ? await loadUnderstand() : null;
    if (atHome === null && understand === null) {
      get().voiceMarkUnloaded({ heardId, said, language });
      return 'unloaded';
    }
    const answerTo = { about: takeAskedAbout({ set, get }), isPicked };
    const thread = get().voiceThread;
    const live = thread !== null && isThreadLive({ thread, workspaceId }) ? thread : null;
    const focus = live === null ? [] : focusWithRowsOf({ thread: live });
    const route: UtteranceRoute =
      atHome ??
      (understand === null
        ? { kind: 'unloaded' }
        : await understand.understandUtterance({
            text: asked,
            language,
            ports,
            answerTo,
            coordinate: ({
              text: heardText,
              language: heardIn,
              ports: heardPorts,
              context,
            }: CoordinateParams) =>
              coordinate({
                text: heardText,
                wholeText: said,
                language: heardIn,
                ports: heardPorts,
                ...(context === undefined ? {} : { context }),
                heardId,
                source,
                workspaceId,
                focus,
                isMemoryTainted: isMemoryTainted({ thread: live }),
                isOpenMic,
                answerTo,
              }),
            ...(live === null
              ? {}
              : { context: voiceContextOf({ thread: live, now: Date.now() }), focus }),
          }));
    const stale = planHereOf({ state: get() });
    const isOldQuestion =
      stale !== null &&
      stale.id === waiting?.id &&
      stale.steps.some((step) => step.pending?.kind === 'clarify');
    if (isOldQuestion && route.kind !== 'notForMe' && route.kind !== 'stale') {
      await get().cancelPlan({ planId: stale.id, reason: REPLACED_BY_NEWER });
    }
    if (route.kind === 'looped') {
      return 'planned';
    }
    if (route.kind === 'stale' || get().voiceHeard?.id !== heardId) {
      return 'empty';
    }
    if (route.kind === 'notForMe' && isOpenMic) {
      patchHeard({ set, heardId, patch: { verdict: 'notForMe' } });
      return 'notUnderstood';
    }
    const open = get().voicePlan;
    if (open !== null && (open.status === 'running' || open.status === 'needs')) {
      await get().cancelPlan({ planId: open.id, reason: REPLACED_BY_NEWER });
    }
    if (route.kind === 'unloaded') {
      get().voiceMarkUnloaded({ heardId, said, language });
      return 'unloaded';
    }
    const unplanned = { set, get, heardId, said, language, source, workspaceId };
    if (route.kind === 'failed') {
      const { failure, reason } = route;
      const error = failure === undefined ? `Couldn't plan these words: ${reason}` : reason;
      await writeUnplanned({ ...unplanned, outcome: error });
      patchHeard({
        set,
        heardId,
        patch: { verdict: 'failed', error, ...(failure !== undefined && { failure }) },
      });
      return 'notUnderstood';
    }
    if (route.kind === 'clarify') {
      await writeUnplanned({ ...unplanned, outcome: route.question });
      patchHeard({ set, heardId, patch: { verdict: 'notUnderstood', question: route.question } });
      noteQuestion({ set, get, said: asked, answerTo });
      if (workspaceId !== null) {
        await get().recordVoiceTurn({
          workspaceId,
          threadId: live?.id ?? get().ensureVoiceTopic({ workspaceId }),
          turn: {
            id: heardId,
            said,
            headline: route.question,
            outcome: 'Asked back',
            refs: [],
            asked: { question: route.question, options: [], picked: null },
          },
        });
      }
      return 'notUnderstood';
    }
    if (route.kind === 'notUnderstood' || route.kind === 'notForMe') {
      await writeUnplanned({ ...unplanned, outcome: NOT_UNDERSTOOD });
      const nearest = nearestCommandsOf({ text: asked, commands: ports.commands });
      patchHeard({ set, heardId, patch: { verdict: 'notUnderstood', nearest } });
      return 'notUnderstood';
    }
    patchHeard({ set, heardId, patch: { verdict: 'planned' } });
    await get().startPlan({
      planId: heardId,
      utterance: said,
      language,
      source,
      steps: route.steps,
      ports,
      focus,
      workspaceId,
      isOpenMic,
    });
    return 'planned';
  };
