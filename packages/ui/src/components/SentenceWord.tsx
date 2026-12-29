import type { ReactNode } from 'react';
import { cn } from '../cn';
import { tintClasses, type Tone } from '../tint';
import { Button } from './Button';
import { FactCard } from './FactCard';
import type { FactCardSpec } from './FactCard/types';

type Props = {
  readonly children: ReactNode;
  readonly tone?: Tone;
  readonly isExpanded?: boolean;
  readonly ariaControls?: string;
  readonly isBusy?: boolean;
  readonly card?: FactCardSpec | null;
  readonly onPress: () => void;
};

export const SentenceWord = ({
  children,
  tone = 'neutral',
  isExpanded,
  ariaControls,
  isBusy = false,
  card = null,
  onPress,
}: Props) => {
  const word = (
    <Button
      variant="word"
      size="word"
      data-sentence-word=""
      aria-expanded={isExpanded}
      aria-controls={ariaControls}
      isBusy={isBusy}
      onClick={onPress}
      className={cn('rounded-sm', tone === 'neutral' ? 'text-foreground' : tintClasses(tone).text)}
    >
      {children}
    </Button>
  );
  return card === null ? word : <FactCard card={card}>{word}</FactCard>;
};
