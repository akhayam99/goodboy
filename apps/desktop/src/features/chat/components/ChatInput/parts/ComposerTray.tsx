import type { ReactNode } from 'react';
import { ComposerTray as ComposerTrayFrame } from '../../../../../shared/components/ComposerTray';
import { SuggestionStack } from './SuggestionStack';

type Props = {
  readonly suggestions: ReadonlyArray<{ readonly key: string; readonly node: ReactNode }>;
};

export const ComposerTray = ({ suggestions }: Props) => (
  <ComposerTrayFrame>
    <SuggestionStack items={suggestions} />
  </ComposerTrayFrame>
);
