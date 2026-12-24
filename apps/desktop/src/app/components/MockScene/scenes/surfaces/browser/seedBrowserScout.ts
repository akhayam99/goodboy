import type { AgentId } from '@goodboy/types';
import { aDelegation, aView } from '../../../../../../features/auto/testing/autoViewFixtures';
import { useAppStore } from '../../../../../../store';
import type { TabLend } from '../../../../../../store/slices/browser-lend/types';

type Params = {
  readonly leadId: AgentId;
  readonly lend: TabLend;
};

export const seedBrowserScout = ({ leadId, lend }: Params): void => {
  const { sessionId, origin, tabId } = lend;
  const base = aDelegation({ key: 'mock-browser-scout', role: 'scout', state: 'running' });
  const scout = {
    ...base,
    request: {
      task: 'Check the checkout page',
      browser: { url: `${origin}/checkout`, site: origin, tabId },
    },
  };
  const view = aView({ phase: 'waiting', delegations: [scout] });
  useAppStore.setState((current) => {
    const agents = current.sessionPhaseRuns[sessionId] ?? [];
    const lead = agents.find((agent) => agent.id === leadId);
    if (lead === undefined) {
      return current;
    }
    return {
      loadAutoTrees: async () => undefined,
      autoTreeViews: {
        ...current.autoTreeViews,
        [sessionId]: [{ ...view, tree: { ...view.tree, sessionId, rootAgentId: leadId } }],
      },
      sessionPhaseRuns: {
        ...current.sessionPhaseRuns,
        [sessionId]: [
          ...agents,
          {
            ...lead,
            id: scout.childAgentId,
            kind: 'scout',
            name: 'Scout',
            parentAgentId: leadId,
          },
        ],
      },
    };
  });
};
