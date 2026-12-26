import type {
  AuxTaskId,
  TaskModelPreference,
  TaskModelPreferences,
  WorkspaceId,
} from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { RoutingPicker } from '../../../../../shared/components/RoutingPicker';
import type { PickedRoute } from '../../../../../shared/components/RoutingPicker/PickedRoute';
import { useAppStore } from '../../../../../store';
import { selectResolution } from '../../../../../store/runtime/models/selectResolution';
import { voiceWorkspaceIdOf } from '../../../../../store/slices/voice/voiceWorkspaceIdOf';
import type { AppState } from '../../../../../store/types';
import { ASSISTANT_NAME } from '../../../ASSISTANT_NAME';

const TASK = 'voice_coordinator';

type TasksParams = {
  readonly current: TaskModelPreferences | null;
  readonly route: PickedRoute | null;
};

const tasksWith = ({ current, route }: TasksParams): TaskModelPreferences | null => {
  const next: { -readonly [Id in AuxTaskId]?: TaskModelPreference } = { ...current };
  delete next[TASK];
  if (route !== null && route.provider !== '') {
    next[TASK] = { providerId: route.provider, model: route.model, effort: route.effort };
  }
  return Object.keys(next).length > 0 ? next : null;
};

type ResolvedParams = {
  readonly state: AppState;
  readonly workspaceId: WorkspaceId | null;
  readonly isAutoOnly: boolean;
};

const resolvedOf = ({ state, workspaceId, isAutoOnly }: ResolvedParams) => {
  const { provider, model, effort } = selectResolution({
    state,
    sessionId: state.currentSessionId,
    workspaceId,
    slot: { kind: 'task', id: TASK },
    isAutoOnly,
  });
  return { provider, model, effort };
};

type SaveParams = {
  readonly route: PickedRoute | null;
};

export const VoiceModelPicker = () => {
  const workspaceId = useAppStore((state) =>
    voiceWorkspaceIdOf({
      state,
      sessionId: state.currentSessionId,
      workspaceId: state.currentWorkspaceId,
    }),
  );
  const tasks = useAppStore((state) =>
    workspaceId === null ? null : (state.workspaceOverrides[workspaceId]?.taskModels ?? null),
  );
  const patchWorkspaceOverrides = useAppStore((state) => state.patchWorkspaceOverrides);
  const connectedProviderIds = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((provider) => provider.connection === 'connected')
        .map((provider) => provider.id),
    ),
  );
  const preference = tasks?.[TASK] ?? null;
  const resolution = useAppStore(
    useShallow((state) => resolvedOf({ state, workspaceId, isAutoOnly: false })),
  );
  const auto = useAppStore(
    useShallow((state) => resolvedOf({ state, workspaceId, isAutoOnly: true })),
  );

  const save = ({ route }: SaveParams): void => {
    if (workspaceId === null) {
      return;
    }
    void patchWorkspaceOverrides({
      workspaceId,
      patch: { taskModels: tasksWith({ current: tasks, route }) },
    });
  };

  return (
    <RoutingPicker
      variant="pill"
      availability="setup"
      ariaLabel={`Model for ${ASSISTANT_NAME}`}
      connectedProviders={connectedProviderIds}
      provider={preference?.providerId ?? resolution.provider}
      model={preference?.model ?? ''}
      effort={{ editable: true, value: preference?.effort ?? resolution.effort ?? 'medium' }}
      recommendation={{
        provider: auto.provider,
        model: auto.model,
        effort: auto.effort ?? undefined,
      }}
      recommendationKind="auto"
      autoTrigger="resolved"
      overridden={preference !== null}
      onReset={() => save({ route: null })}
      resetLabel="Back to Auto"
      disabled={workspaceId === null}
      onChange={(route) => save({ route })}
    />
  );
};
