import { isOffered } from '../../../shared/platform/isOffered';
import { CalendarConnectActions } from './CalendarConnectActions';
import { ConnectSection } from './ConnectSection';

type Props = {
  readonly onConnected: () => void;
};

export const CalendarConnect = ({ onConnected }: Props) => (
  <ConnectSection label="Connect a calendar">
    <p className="max-w-prose text-ui text-muted-foreground">
      See your meetings beside your agents.
    </p>
    <CalendarConnectActions
      isMacOffered={isOffered({ thing: 'systemCalendar' })}
      onConnected={onConnected}
    />
  </ConnectSection>
);
