import type { ComponentType } from 'react';
import { DecisionCardsScene } from './DecisionCardsScene';

export const DECISION_CARDS_SCENES = {
  'decision-cards': () => <DecisionCardsScene />,
  'decision-cards-360': () => <DecisionCardsScene isNarrow />,
} satisfies Readonly<Record<string, ComponentType>>;
