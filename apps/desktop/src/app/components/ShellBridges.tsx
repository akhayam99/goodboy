import { NotificationToastBridge } from '../../features/notifications/components/NotificationToastBridge';
import { ReportSheetHost } from '../../features/bug-report/components/ReportSheetHost';
import { LastCrashBridge } from '../../features/bug-report/components/LastCrashBridge';
import { VoiceControlBridge } from '../../features/voice/components/VoiceControlBridge';
import { AwayChipBridges } from './AwayChipBridges';

export const ShellBridges = () => (
  <>
    <NotificationToastBridge />
    <VoiceControlBridge />
    <AwayChipBridges />
    <ReportSheetHost />
    <LastCrashBridge />
  </>
);
