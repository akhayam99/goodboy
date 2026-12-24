import { brandId, type VoiceTurnItem, type WorkspaceId } from '@goodboy/types';
import { openChoiceOf } from '../../../features/voice/openChoiceOf';
import { choiceStepOf } from './choiceStepOf';
import type { GetFn, PickTurnChoiceParams, SetFn } from './types';
import { writeTurn } from './writeTurn';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const pickTurnChoice =
  ({ set, get }: Deps) =>
  async ({
    turnId,
    optionIndex,
    source = 'typed',
    ports,
  }: PickTurnChoiceParams): Promise<boolean> => {
    const entry = get().voiceTurns[turnId];
    if (entry === undefined) {
      return false;
    }
    const open = openChoiceOf({ items: entry.items });
    const option = open?.choice.options[optionIndex];
    if (open === null || option === undefined) {
      return false;
    }
    const items: ReadonlyArray<VoiceTurnItem> = entry.items.map((item, index) =>
      index === open.at && item.kind === 'choice' ? { ...item, picked: optionIndex } : item,
    );
    const isSaved = await writeTurn({ set, get, entry: { ...entry, items } });
    if (!isSaved) {
      return false;
    }
    const workspaceId =
      entry.workspaceId === null ? null : brandId<WorkspaceId>({ value: entry.workspaceId });
    if (workspaceId !== null) {
      await get().noteVoicePick({ workspaceId, turnId, picked: option });
    }
    const step = choiceStepOf({ step: open.choice.steps?.[optionIndex] });
    if (step !== null) {
      await get().startPlan({
        utterance: option,
        language: entry.languages[0] ?? null,
        source,
        steps: [step],
        ports,
        focus: entry.place.refs,
        workspaceId,
      });
      return true;
    }
    const verdict = await get().submitUtterance({
      text: option,
      language: entry.languages[0] ?? null,
      source,
      isPicked: true,
      ports,
    });
    return verdict === 'planned';
  };
