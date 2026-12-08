import { Eyebrow } from '@goodboy/ui';

type Props = {
  readonly label: string;
};

export const SettingsRailHeading = ({ label }: Props) => (
  <h2 className="flex h-6 min-w-0 items-center px-2">
    <Eyebrow label={label} className="min-w-0 truncate" />
  </h2>
);
