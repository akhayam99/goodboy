import { Suspense, lazy } from 'react';
import type { ComponentProps } from 'react';
import { loadTerminalFont } from './terminalFont';

const Panel = lazy(() =>
  Promise.all([import('./index'), loadTerminalFont()]).then(([module]) => ({
    default: module.GenericTerminalPanel,
  })),
);

type Props = ComponentProps<typeof Panel>;

export const LazyGenericTerminalPanel = (props: Props) => (
  <Suspense
    fallback={
      <p role="status" className="text-meta text-muted-foreground">
        Starting the shell
      </p>
    }
  >
    <Panel {...props} />
  </Suspense>
);

export type { TerminalDriver } from './index';
