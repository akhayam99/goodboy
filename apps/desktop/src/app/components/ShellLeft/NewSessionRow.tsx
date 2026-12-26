import { Plus } from '@goodboy/ui/icons';
import { ICON_SIZE, Kbd, SelectableRow, SIDEBAR_ROW_CLASS, StatusDot } from '@goodboy/ui';
import { requestNewSession } from '../../../features/session/requestNewSession';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { useNewSessionState } from '../../hooks/useNewSessionState';

type Props = {
  readonly isCurrent: boolean;
};

export const NewSessionRow = ({ isCurrent }: Props) => {
  const { label, name, isDraftWaiting } = useNewSessionState();
  return (
    <SelectableRow
      selected={isCurrent}
      selectedLook="place"
      ariaCurrent={isCurrent ? 'page' : undefined}
      ariaLabel={name}
      title={name}
      shortcut="session.new"
      tooltipSide="right"
      dataAttributes={{ 'data-new-session': '' }}
      className={SIDEBAR_ROW_CLASS}
      onClick={requestNewSession}
    >
      <span className="flex size-5 shrink-0 items-center justify-center">
        <Plus size={ICON_SIZE.row} aria-hidden />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {isDraftWaiting ? <StatusDot tone="warning" size="sm" className="shrink-0" /> : null}
      <Kbd aria-hidden>{shortcutGlyphs('session.new')}</Kbd>
    </SelectableRow>
  );
};
