import type { ReactNode } from 'react';

export type ConnectStepStatus = 'later' | 'current' | 'working' | 'done' | 'broken';

export type ConnectStep = {
  readonly id: string;
  readonly status: ConnectStepStatus;
  readonly title: string;
  readonly help?: string | null;
  readonly end?: ReactNode;
  readonly body?: ReactNode;
};
