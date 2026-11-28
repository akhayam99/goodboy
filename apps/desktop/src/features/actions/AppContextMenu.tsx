import { ContextMenu, type MenuEntry, type MenuPoint } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly point: MenuPoint;
  readonly entries: ReadonlyArray<MenuEntry>;
  readonly onClose: () => void;
};

export const AppContextMenu = ({ label, point, entries, onClose }: Props) => (
  <ContextMenu label={label} point={point} entries={entries} onClose={onClose} />
);
