import type { FactCardSpec } from '@goodboy/ui';
import type { Session, SessionStageInfo } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAgentRouting } from '../../../../shared/hooks/useAgentRouting';
import { useNow } from '../../../../shared/hooks/useNow';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { modelLineOf } from '../../../providers/modelLine/modelLineOf';
import { otherAttentionLinesOf } from '../../session-stage';
import { replyTextOf } from '../../stateWord/replyTextOf';
import { stateWordSubjectOf } from '../../stateWord/stateWordSubjectOf';

type Params = {
  readonly session: Session;
  readonly info: SessionStageInfo;
};

const AGE_CADENCE_MS = 30_000;

export const useStateWordCard = ({ session, info }: Params): FactCardSpec | null => {
  const subject = useAppStore(useShallow((state) => stateWordSubjectOf({ state, session, info })));
  const agentId = subject?.agentId ?? null;
  const agent = useAppStore((state) =>
    agentId === null
      ? null
      : ((state.sessionPhaseRuns[session.id] ?? []).find(({ id }) => id === agentId) ?? null),
  );
  const routing = useAgentRouting({ agent });
  const at = subject?.at ?? null;
  const now = useNow(AGE_CADENCE_MS, at !== null);
  if (subject === null) {
    return null;
  }
  const text = replyTextOf({ text: subject.text }) ?? agent?.name;
  const model = modelLineOf({
    provider: routing?.provider ?? null,
    model: routing?.model ?? null,
    effort: null,
  });
  const rest = [
    ...(subject.moreCount > 0 ? [`and ${subject.moreCount} more`] : []),
    ...otherAttentionLinesOf({ info }).map(({ words }) => words),
  ];
  return {
    title: subject.title,
    ...(at === null ? {} : { sub: formatAge({ from: at, now }) }),
    ...(text === undefined ? {} : { task: text, isTaskShort: true }),
    ...(model === null
      ? {}
      : {
          models: [
            {
              key: model.name,
              name: model.name,
              ...(model.provider === null ? {} : { mark: <ProviderGlyph id={model.provider} /> }),
            },
          ],
        }),
    facts: [],
    ...(rest.length === 0 ? {} : { footnote: rest.join(' · ') }),
  };
};
