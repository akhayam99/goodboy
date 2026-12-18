const MOUNT_REF_MAX_CHARS = 80;
const MOUNT_REF_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

type RefParams = {
  readonly value: string;
};

export const isHostMountRef = ({ value }: RefParams): boolean =>
  value.length > 0 && value.length <= MOUNT_REF_MAX_CHARS && MOUNT_REF_RE.test(value);
