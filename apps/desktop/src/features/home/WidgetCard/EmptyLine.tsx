import type { ReactNode } from 'react';
import { EmptyLine as LineState } from '@goodboy/ui';

type Props = {
  readonly text: string;
  readonly action?: ReactNode;
};

export const EmptyLine = ({ text, action }: Props) => <LineState action={action}>{text}</LineState>;
