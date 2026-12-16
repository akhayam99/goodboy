import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

const DONE_PHASES: ReadonlySet<string> = new Set(['finished', 'stopped', 'stopping']);

export const leadEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      (state.autoTreeViews?.[session.id] ?? []).map((view): IndexEntry => {
        const isLive = !DONE_PHASES.has(view.tree.phase);
        return {
          value: view.tree.rootAgentId,
          label: isLive ? 'The working Lead' : 'A finished Lead',
          secondary: [session.goal],
          detail: session.goal,
          sessionId: session.id,
          projectId: null,
          activityAt: view.tree.updatedAt,
          isLive,
        };
      }),
    );
