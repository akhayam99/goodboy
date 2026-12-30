import { MailBridge } from '../../features/mail/components/MailBridge';
import { NotificationToastBridge } from '../../features/notifications/components/NotificationToastBridge';
import { ReportSheetHost } from '../../features/bug-report/components/ReportSheetHost';
import { LastCrashBridge } from '../../features/bug-report/components/LastCrashBridge';
import { VoiceCardHost } from '../../features/voice/components/VoiceCard/VoiceCardHost';
import { VoiceControlBridge } from '../../features/voice/components/VoiceControlBridge';
import { WordHint } from '../../features/voice/components/WordHint';
import { AwayChipBridges } from './AwayChipBridges';
import { HeldAnswerBridge } from './HeldAnswerBridge';
import { LimitContinueClock } from './LimitContinueClock';
import { TeamFeed } from './TeamFeed';
import { TrackerFeed } from './TrackerFeed';

export const ShellBridges = () => (
  <>
    <NotificationToastBridge />
    <VoiceControlBridge />
    <VoiceCardHost />
    <WordHint />
    <MailBridge />
    <TrackerFeed />
    <TeamFeed />
    <HeldAnswerBridge />
    <LimitContinueClock />
    <AwayChipBridges />
    <ReportSheetHost />
    <LastCrashBridge />
  </>
);
