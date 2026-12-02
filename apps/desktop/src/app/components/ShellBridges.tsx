import { NotificationToastBridge } from '../../features/notifications/components/NotificationToastBridge';
import { ReportSheetHost } from '../../features/bug-report/components/ReportSheetHost';
import { LastCrashBridge } from '../../features/bug-report/components/LastCrashBridge';
import { AwayChipBridges } from './AwayChipBridges';

export const ShellBridges = () => (
  <>
    <NotificationToastBridge />
    <AwayChipBridges />
    <ReportSheetHost />
    <LastCrashBridge />
  </>
);
