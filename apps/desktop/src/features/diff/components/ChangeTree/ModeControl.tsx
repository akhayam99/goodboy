import { SegmentedTabs, type SegmentedTabOption } from '@goodboy/ui';

export type FilesShown = 'changed' | 'left' | 'all';

export type ShownParams = {
  readonly shown: FilesShown;
};

type Props = {
  readonly shown: FilesShown;
  readonly onShown: (params: ShownParams) => void;
  readonly left: number | null;
  readonly hasAllFiles?: boolean;
};

export const ModeControl = ({ shown, onShown, left, hasAllFiles = true }: Props) => {
  const options: ReadonlyArray<SegmentedTabOption<FilesShown>> = [
    { value: 'changed', label: 'Changed' },
    ...(left === null ? [] : [{ value: 'left', label: `${left} left` } as const]),
    ...(hasAllFiles ? [{ value: 'all', label: 'All files' } as const] : []),
  ];
  return (
    <SegmentedTabs
      ariaLabel="Files shown"
      size="xs"
      value={shown}
      options={options}
      onChange={(next) => onShown({ shown: next })}
    />
  );
};
