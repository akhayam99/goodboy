import type { ReactNode } from 'react';
import { tintClasses, type Tone } from '@goodboy/ui';

type Props = {
  readonly tone: Tone;
  readonly children: ReactNode;
};

export const ActivityStateWord = ({ tone, children }: Props) => (
  <span className={tone === 'neutral' ? '' : tintClasses(tone).text}>{children}</span>
);
