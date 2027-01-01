import type { ReactNode } from 'react';
import { AppShell, type DockGridSpec } from '@goodboy/ui';
import type { StudioKind } from '../../../../store';
import { usePageDetail } from '../../../hooks/usePageDetail';
import { PageDetail } from '../../PageDetail';
import { StudioFrame } from '../../StudioFrame';

type Props = {
  readonly kind: StudioKind;
  readonly leftRail: ReactNode;
  readonly drawer?: ReactNode;
  readonly dockGrid?: DockGridSpec | null;
  readonly children: ReactNode;
};

const noop = (): void => undefined;

export const PageCellShell = ({
  kind,
  leftRail,
  drawer = null,
  dockGrid = null,
  children,
}: Props) => {
  const panel = usePageDetail();
  return (
    <AppShell
      leftRail={leftRail}
      main={
        <StudioFrame kind={kind} placement="cell" onClose={noop}>
          {children}
        </StudioFrame>
      }
      detail={panel === null ? null : <PageDetail />}
      {...panel}
      drawer={drawer}
      dockGrid={dockGrid}
    />
  );
};
