import { Plus } from '@goodboy/ui/icons';
import { ICON_SIZE, Kbd, SelectableRow, StatusDot } from '@goodboy/ui';
import { requestNewSession } from '../../../features/session/requestNewSession';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { useNewSessionState } from '../../hooks/useNewSessionState';

export const NewSessionRow = () => {
  const { label, name, isDraftWaiting } = useNewSessionState();
  return (
    <SelectableRow
      selected={false}
      ariaLabel={name}
      title={name}
      shortcut="session.new"
      tooltipSide="right"
      dataAttributes={{ 'data-new-session': '' }}
      className="h-8 shrink-0 items-center gap-tight px-2 text-ui"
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
