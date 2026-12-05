import { KeyHint } from '@goodboy/ui';
import { shortcutGlyphs, type ShortcutId } from '../../keyboard/registry';

type Props = {
  readonly keys: ReadonlyArray<{ readonly label: string; readonly id: ShortcutId }>;
};

export const PickerKeysHead = ({ keys }: Props) => (
  <div className="flex items-center gap-4 px-3 pt-2 text-meta text-muted-foreground">
    {keys.map(({ label, id }) => (
      <span key={id} className="inline-flex items-center gap-2">
        {label}
        <KeyHint keys={shortcutGlyphs(id)} />
      </span>
    ))}
  </div>
);
