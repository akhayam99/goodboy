import { Band } from '@goodboy/ui';
import { currentPlatform } from '../../../../shared/platform';
import { ShortcutPlaneRowView } from './ShortcutPlaneRowView';
import { SHORTCUT_PLANES } from './shortcutPlanes';

export const ShortcutPlaneTable = () => {
  const isMac = currentPlatform() === 'darwin';
  return (
    <Band
      inset="content"
      label="How the keys work"
      hint="Every key sits in one of these groups."
      headingLevel={3}
    >
      <ul className="flex flex-col gap-default">
        {SHORTCUT_PLANES.filter((plane) => isMac || !plane.isMacOnly).map((plane) => (
          <ShortcutPlaneRowView key={plane.key} plane={plane} />
        ))}
      </ul>
    </Band>
  );
};
