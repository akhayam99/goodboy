import type { ReactNode } from 'react';
import { usePillView } from '../../hooks/usePillView';
import { PillBar } from './PillBar';

type Props = {
  readonly children: ReactNode;
};

export const VoiceAnywhere = ({ children }: Props) => (
  <PillBar view={usePillView()}>{children}</PillBar>
);
