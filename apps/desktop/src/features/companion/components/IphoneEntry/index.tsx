import { Smartphone } from '@goodboy/ui/icons';
import { ICON_SIZE, SelectableRow, StatusMark } from '@goodboy/ui';
import { dispatchWindowEvent } from '../../../../shared/lib/dispatchWindowEvent';
import { useNow } from '../../../../shared/hooks/useNow';
import { NAMES } from '../../../../shared/utils/names';
import type { BridgeFault } from '../../bridge';
import type { Link } from '../../linkOf';
import { entryToneOf } from './entryToneOf';
import { iphoneWordOf } from './iphoneWordOf';

type Props = {
  readonly link: Link;
  readonly fault: BridgeFault | null;
  readonly onSelect: () => void;
};

const CLOCK_MS = 30_000;

export const IphoneEntry = ({ link, fault, onSelect }: Props) => {
  const now = useNow(CLOCK_MS, link.phone !== null);
  const tone = entryToneOf({ state: link.state });
  const word = iphoneWordOf({ link, fault, now });
  return (
    <li>
      <SelectableRow
        selected={false}
        testId={`iphone-entry-${link.state}`}
        ariaLabel={`${NAMES.iphone}, ${word}`}
        onClick={() => {
          onSelect();
          dispatchWindowEvent({ name: 'goodboy:open-pair-device' });
        }}
        className="min-h-8 items-center gap-2 rounded-sm px-2 text-meta"
      >
        <Smartphone size={ICON_SIZE.row} aria-hidden className="shrink-0 text-muted-foreground" />
        <span className="flex-1 truncate text-left text-foreground">{NAMES.iphone}</span>
        {tone === null ? null : <StatusMark mark={{ kind: 'dot', tone }} />}
        <span className="truncate text-right text-faint-foreground">{word}</span>
      </SelectableRow>
    </li>
  );
};
