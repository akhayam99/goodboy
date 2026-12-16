import type { AppStore } from '../../../../store/store';
import { agentLabelOf } from '../../map/agentLabelOf';
import { askInputText } from '../../map/askInputText';
import { askLabelOf } from '../../map/askLabelOf';
import { sessionAsksOf } from '../../map/sessionAsksOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const askEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.sessions
    .filter((session) => session.deletedAt == null)
    .flatMap((session) =>
      sessionAsksOf({ state, sessionId: session.id }).map(({ agentId, ask }): IndexEntry => {
        const who = agentLabelOf({ state, agentId });
        return {
          value: ask.toolUseId,
          label: askLabelOf({ ask }),
          secondary: [ask.toolName, askInputText({ input: ask.input }) ?? '', who].filter(
            (text) => text.length > 0,
          ),
          detail: who,
          sessionId: session.id,
          projectId: null,
          activityAt: 0,
        };
      }),
    );
