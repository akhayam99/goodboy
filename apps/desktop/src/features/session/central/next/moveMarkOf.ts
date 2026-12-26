import type { Tone } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { WORK_STATE_TONE } from '../../../../shared/utils/workStateTone';
import { SUGGESTION_ICONS } from '../../../suggestions/suggestionIcons';
import type { SuggestionKind } from '../../../suggestions/types';
import type { ActionCardModel } from './actionCardsOf';

type Params = {
  readonly card: Pick<ActionCardModel, 'source'>;
};

type MoveMark = Readonly<{
  icon: IconGlyph;
  tone: Tone;
}>;

const TONE_OF: Readonly<Partial<Record<SuggestionKind, Tone>>> = {
  'fix-checks': WORK_STATE_TONE['checks-failing'],
  'run-failing-test': WORK_STATE_TONE['checks-failing'],
  'rerun-check': WORK_STATE_TONE['checks-failing'],
  'retry-agent': WORK_STATE_TONE.failed,
  'rebase-project': WORK_STATE_TONE.conflicts,
  'merge-series': WORK_STATE_TONE.ready,
  'plan-ready': WORK_STATE_TONE['needs-you'],
  'answer-questions': WORK_STATE_TONE['needs-you'],
  'approve-tool': WORK_STATE_TONE['needs-you'],
};

const OWNER_ICON = {
  fixRun: CONCEPT_ICONS.resolve,
  agent: CONCEPT_ICONS.agents,
  question: CONCEPT_ICONS.questions,
  rebase: CONCEPT_ICONS.branch,
} as const;

export const moveMarkOf = ({ card: { source } }: Params): MoveMark => {
  switch (source.kind) {
    case 'suggestion':
      return {
        icon: SUGGESTION_ICONS[source.suggestion.kind],
        tone: TONE_OF[source.suggestion.kind] ?? 'neutral',
      };
    case 'owner':
      return { icon: OWNER_ICON[source.owner.kind], tone: WORK_STATE_TONE['needs-you'] };
    case 'auto':
      return {
        icon: source.target.kind === 'approve' ? CONCEPT_ICONS.plan : CONCEPT_ICONS.runFailed,
        tone:
          source.target.kind === 'approve' ? WORK_STATE_TONE['needs-you'] : WORK_STATE_TONE.failed,
      };
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
};
