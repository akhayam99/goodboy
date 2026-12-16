import type { VoiceHistorySource } from '@goodboy/types';
import { controlOf } from '../../../features/commands/controlOf';
import { nearestCommandsOf } from '../../../features/commands/nearestCommandsOf';
import { verbConfirmOf } from '../../../features/commands/verbConfirmOf';
import { NOT_UNDERSTOOD } from '../../../features/voice/historyOutcomeOf';
import { isThreadLive } from '../../../features/voice/thread/isThreadLive';
import { voiceContextOf } from '../../../features/voice/thread/voiceContextOf';
import { patchHeard } from './patchHeard';
import type { CoordinateParams, GetFn, SetFn, SubmitUtteranceParams, SubmitVerdict } from './types';
import { understandUtterance } from './understandUtterance';
import type { UtteranceRoute } from './utteranceRoute';
import { writeHistory } from './writeHistory';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly coordinate: (params: CoordinateParams) => Promise<UtteranceRoute>;
};

type UnplannedParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly heardId: string;
  readonly said: string;
  readonly language: string | null;
  readonly source: VoiceHistorySource;
  readonly outcome: string;
};

const writeUnplanned = async ({
  set,
  get,
  heardId,
  said,
  language,
  source,
  outcome,
}: UnplannedParams): Promise<void> => {
  await writeHistory({
    set,
    get,
    entry: {
      id: heardId,
      said,
      language,
      source,
      outcome,
      status: 'failed',
      steps: [],
      createdAt: new Date().toISOString(),
    },
  });
  set({ voicePlan: null });
};

export const submitUtterance =
  ({ set, get, coordinate }: Deps) =>
  async ({
    text,
    language,
    source,
    isFloating = false,
    ports,
  }: SubmitUtteranceParams): Promise<SubmitVerdict> => {
    const said = text.trim();
    if (said === '') {
      return 'empty';
    }
    const heardId = crypto.randomUUID();
    const workspaceId = ports.readWorkspace();
    const captureId = source === 'voice' ? (get().voiceHeard?.captureId ?? null) : null;
    get().voiceShowHeard({
      isFloating,
      heard: {
        id: heardId,
        captureId,
        said,
        partial: '',
        source,
        language,
        verdict: 'working',
        error: null,
      },
    });
    const control =
      controlOf({ text: said, commands: ports.commands }) ??
      verbConfirmOf({ text: said, plan: get().voicePlan });
    const verdict = control === null ? 'none' : await get().runControl({ control, said, ports });
    if (verdict !== 'none') {
      patchHeard({ set, heardId, patch: { verdict: 'planned' } });
      return verdict === 'ran' ? 'planned' : 'notUnderstood';
    }
    if (workspaceId !== null && get().voiceThread?.workspaceId !== workspaceId) {
      await get().loadVoiceThread({ workspaceId });
    }
    const thread = get().voiceThread;
    const live =
      thread !== null && isThreadLive({ thread, workspaceId, now: Date.now() }) ? thread : null;
    const route = await understandUtterance({
      text: said,
      language,
      ports,
      coordinate,
      ...(live === null ? {} : { context: voiceContextOf({ thread: live }), focus: live.focus }),
    });
    if (route.kind === 'stale' || get().voiceHeard?.id !== heardId) {
      return 'empty';
    }
    const open = get().voicePlan;
    if (open !== null && (open.status === 'running' || open.status === 'needs')) {
      await get().cancelPlan({ planId: open.id });
    }
    const unplanned = { set, get, heardId, said, language, source };
    if (route.kind === 'failed') {
      const error = `Couldn't plan these words: ${route.reason}`;
      await writeUnplanned({ ...unplanned, outcome: error });
      patchHeard({ set, heardId, patch: { verdict: 'failed', error } });
      return 'notUnderstood';
    }
    if (route.kind === 'clarify') {
      await writeUnplanned({ ...unplanned, outcome: route.question });
      patchHeard({ set, heardId, patch: { verdict: 'notUnderstood', question: route.question } });
      if (workspaceId !== null) {
        await get().recordVoiceTurn({
          workspaceId,
          turn: { id: heardId, said, headline: route.question, outcome: 'Asked back', refs: [] },
        });
      }
      return 'notUnderstood';
    }
    if (route.kind === 'notUnderstood') {
      await writeUnplanned({ ...unplanned, outcome: NOT_UNDERSTOOD });
      const nearest = nearestCommandsOf({ text: said, commands: ports.commands });
      patchHeard({ set, heardId, patch: { verdict: 'notUnderstood', nearest } });
      return 'notUnderstood';
    }
    patchHeard({ set, heardId, patch: { verdict: 'planned' } });
    await get().startPlan({
      utterance: said,
      language,
      source,
      steps: route.steps,
      isGuessed: route.isGuessed === true,
      ports,
      focus: live?.focus ?? [],
      workspaceId,
    });
    return 'planned';
  };
