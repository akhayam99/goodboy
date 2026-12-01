import type { ListboxOption } from '@goodboy/ui';
import type { MountId, SessionMountView } from '@goodboy/types';

type Params = {
  readonly mounts: ReadonlyArray<SessionMountView>;
  readonly picked: MountId | null;
};

export type StartRunBranchChoice = Readonly<{
  options: ReadonlyArray<ListboxOption<string>>;
  value: string;
  label: string;
  anyValue: string;
}>;

const ANY_VALUE = '';

const ANY_LABEL = 'Any branch';

const GONE_LABEL = 'Branch no longer in this session';

export const startRunBranchOptionsOf = ({
  mounts,
  picked,
}: Params): StartRunBranchChoice | null => {
  const named = mounts.filter((mount) => mount.isAttached && mount.branch.trim() !== '');
  const entries = named.map((mount) => ({
    value: mount.id,
    label:
      named.filter((other) => other.branch === mount.branch).length > 1
        ? `${mount.mountName}: ${mount.branch}`
        : mount.branch,
  }));
  const isGone = picked !== null && !entries.some((entry) => entry.value === picked);
  const known = isGone ? [...entries, { value: picked, label: GONE_LABEL }] : entries;
  const [only] = known;
  if (only === undefined) {
    return null;
  }
  const options = known.length === 1 ? [only] : [{ value: ANY_VALUE, label: ANY_LABEL }, ...known];
  const value = picked ?? (known.length === 1 ? only.value : ANY_VALUE);
  return {
    options,
    value,
    label: options.find((option) => option.value === value)?.label ?? ANY_LABEL,
    anyValue: ANY_VALUE,
  };
};
