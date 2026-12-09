import { FieldError } from '@goodboy/ui';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { useShortcutOverrides } from '../../../../shared/keyboard/overrides/useShortcutOverrides';
import { ShortcutGroupSurface } from './ShortcutGroupSurface';
import { SHORTCUT_COLUMNS } from './shortcutRows';
import { useShortcutRecorder } from './useShortcutRecorder';

export const ShortcutsSection = () => {
  const overrides = useShortcutOverrides();
  const recorder = useShortcutRecorder({ overrides });
  return (
    <div className="flex flex-col gap-default">
      <p className="text-meta text-muted-foreground">
        {`Click a key to change it. On a row, right click or ${shortcutGlyphs('menu.open')} opens its actions.`}
      </p>
      <FieldError id={recorder.messageId} error={recorder.message} />
      <div id="keyboard-shortcuts-list" className="grid grid-cols-2 gap-default">
        {SHORTCUT_COLUMNS.map((column) => (
          <div
            key={column.join('-')}
            className="flex min-w-0 flex-col gap-default [&>section:last-child]:flex-1"
          >
            {column.map((group) => (
              <ShortcutGroupSurface
                key={group}
                group={group}
                overrides={overrides}
                recorder={recorder}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
