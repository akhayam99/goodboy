import { FoldLine } from '@goodboy/ui';
import { DecisionMark } from './DecisionMark';

type Props = {
  readonly id: string;
  readonly question: string;
  readonly look: 'page' | 'row';
  readonly onChoose: () => void;
};

export const DecisionWaiting = ({ id, question, look, onChoose }: Props) => (
  <FoldLine
    look={look}
    glyph={<DecisionMark kind="waits" />}
    dataAttributes={{ 'data-decision-line': id, 'data-decision-state': 'waits' }}
    onSelect={onChoose}
  >
    <span className="text-foreground">{question}</span>
    <span className="text-faint-foreground">{' waits after this one'}</span>
  </FoldLine>
);
