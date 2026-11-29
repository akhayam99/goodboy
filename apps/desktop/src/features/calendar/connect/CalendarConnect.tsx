import { currentPlatform } from '../../../shared/platform';
import { CalendarConnectActions } from './CalendarConnectActions';
import { ConnectSection } from './ConnectSection';

type Props = {
  readonly onConnected: () => void;
};

export const CalendarConnect = ({ onConnected }: Props) => (
  <ConnectSection label="Connect a calendar">
    <p className="max-w-prose text-ui text-muted-foreground">
      See your meetings next to your agents. Goodboy only reads your calendar.
    </p>
    <CalendarConnectActions
      isMacOffered={currentPlatform() === 'darwin'}
      onConnected={onConnected}
    />
  </ConnectSection>
);
