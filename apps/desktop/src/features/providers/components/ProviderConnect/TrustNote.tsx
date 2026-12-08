import { ShieldCheck } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';

const TRUST_COPY = 'You sign in with the provider. Goodboy never sees your credentials.';

export const TrustNote = () => {
  return (
    <p className="flex items-start gap-2 text-meta text-muted-foreground">
      <ShieldCheck size={ICON_SIZE.row} aria-hidden className="mt-0.5 shrink-0" />
      <span>{TRUST_COPY}</span>
    </p>
  );
};
