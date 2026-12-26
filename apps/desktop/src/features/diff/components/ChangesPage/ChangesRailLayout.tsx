import type { ReactNode } from 'react';
import { StudioRailLayout } from '@goodboy/ui';
import { CHANGES_RAIL_SURFACE } from '../../changesRailSurface';

type Props = {
  readonly isFramed: boolean;
  readonly isCollapsed: boolean;
  readonly onCollapsedChange: (isCollapsed: boolean) => void;
  readonly header: ReactNode;
  readonly rail: ReactNode | null;
  readonly onRailBody: (node: HTMLDivElement | null) => void;
  readonly detail: ReactNode;
};

const RAIL_MAX_PX = 560;

export const ChangesRailLayout = ({
  isFramed,
  isCollapsed,
  onCollapsedChange,
  header,
  rail,
  onRailBody,
  detail,
}: Props) => (
  <StudioRailLayout
    railLabel="Files"
    railWidth={isFramed ? 'wide' : 'standard'}
    {...(isFramed && { max: RAIL_MAX_PX })}
    surface={CHANGES_RAIL_SURFACE}
    placement="page"
    isCollapsed={isCollapsed}
    onCollapsedChange={onCollapsedChange}
    hasPageOutside={isFramed}
    railHeader={header}
    rail={
      rail === null ? null : (
        <div ref={onRailBody} className="flex min-h-0 flex-1 flex-col">
          {rail}
        </div>
      )
    }
    detail={detail}
  />
);
