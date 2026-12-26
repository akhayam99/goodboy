import { useCallback } from 'react';
import { STANDING_SLOT } from '@goodboy/core/context';
import type { ContextSlot } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { SESSION_ID } from '../../activityRunSeed';
import { ActivityRunScene } from '../../ActivityRunScene';
import { seedFullRoom } from './seedFullRoom';

export type StandingState = 'full' | 'fresh' | 'finished' | 'state-line' | 'no-goal';

type Props = {
  readonly state: StandingState;
  readonly isContextShown?: boolean;
  readonly isRoomFull?: boolean;
};

const MINUTE_MS = 60_000;

const GOAL =
  'A redelivered webhook credits the account exactly once, in payments-api and in ledger-core, and support can see in notify-relay why a delivery waits.';

const SENTENCE: Readonly<Record<StandingState, string | null>> = {
  full: "The double credit is fixed. Support can't see yet why a delivery waits.",
  fresh: null,
  finished: 'The double credit is fixed and support sees why a delivery waits.',
  'state-line': null,
  'no-goal': "The double credit is fixed. Support can't see yet why a delivery waits.",
};

const AGE_MINUTES: Readonly<Record<StandingState, number>> = {
  full: 2,
  fresh: 0,
  finished: 1_500,
  'state-line': 0,
  'no-goal': 2,
};

type SlotsParams = Pick<Props, 'state'> & {
  readonly slots: ReadonlyArray<ContextSlot>;
};

const slotsFor = ({ state, slots }: SlotsParams): ReadonlyArray<ContextSlot> => {
  const text = SENTENCE[state];
  const at = new Date(Date.now() - AGE_MINUTES[state] * MINUTE_MS).toISOString();
  return [
    { key: 'goal', value: state === 'no-goal' ? '' : GOAL, enabled: true },
    ...(state === 'fresh'
      ? []
      : slots.filter((slot) => slot.key !== 'goal' && slot.key !== STANDING_SLOT)),
    ...(text === null
      ? []
      : [{ key: STANDING_SLOT, value: JSON.stringify({ text, at }), enabled: true }]),
  ];
};

export const StandingScene = ({ state, isContextShown = false, isRoomFull = false }: Props) => {
  const seed = useCallback(() => {
    useAppStore.setState((current) => {
      const agents = current.sessionPhaseRuns[SESSION_ID] ?? [];
      return {
        sessionSlots: {
          ...current.sessionSlots,
          [SESSION_ID]: slotsFor({ state, slots: current.sessionSlots[SESSION_ID] ?? [] }),
        },
        ...(state === 'finished' && {
          mountGithub: Object.fromEntries(
            Object.entries(current.mountGithub).map(([id, mount]) => [
              id,
              mount.pr === null ? mount : { ...mount, pr: { ...mount.pr, state: 'merged' } },
            ]),
          ),
        }),
        ...(state === 'fresh' && {
          sessionPhaseRuns: {
            [SESSION_ID]: agents.filter((agent) => agent.status === 'running').slice(0, 1),
          },
          sessionDecisions: { [SESSION_ID]: [] },
          contextUpdatedAt: {},
          sessionOpenQuestions: { [SESSION_ID]: [] },
          sessionEvents: { [SESSION_ID]: [] },
          sessionPlans: { [SESSION_ID]: [] },
          sessionContextItems: { [SESSION_ID]: [] },
          sessionExternalTasks: { [SESSION_ID]: [] },
          sessionProjectMounts: {
            [SESSION_ID]: (current.sessionProjectMounts[SESSION_ID] ?? []).slice(0, 1),
          },
          sessionGithub: {},
          mountGithub: {},
        }),
      };
    });
    if (isRoomFull) {
      seedFullRoom();
    }
  }, [isRoomFull, state]);
  return (
    <ActivityRunScene
      onSeeded={seed}
      isFinished={state === 'finished'}
      {...(isContextShown && { contextSection: 'goal' as const })}
    />
  );
};
