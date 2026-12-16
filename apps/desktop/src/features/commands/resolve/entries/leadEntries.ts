import type { AppStore } from '../../../../store/store';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

type AskParams = {
  readonly ask: string | null;
};

const DONE_PHASES: ReadonlySet<string> = new Set(['finished', 'stopped', 'stopping']);

const firstLineOf = ({ ask }: AskParams): string => (ask ?? '').split('\n')[0]?.trim() ?? '';

export const leadEntries = ({ state, now }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      (state.autoTreeViews?.[session.id] ?? []).map((view): IndexEntry => {
        const isLive = !DONE_PHASES.has(view.tree.phase);
        const ask = firstLineOf({ ask: view.rootAsk });
        const stateWord = isLive ? 'working' : 'finished';
        return {
          value: view.tree.rootAgentId,
          label: ask === '' ? session.goal : ask,
          secondary: [ask === '' ? session.goal : ask],
          detail: [stateWord, formatAge({ from: view.tree.updatedAt, now })]
            .filter((text) => text !== '')
            .join(' · '),
          sessionId: session.id,
          projectId: null,
          activityAt: view.tree.updatedAt,
          isLive,
        };
      }),
    );
