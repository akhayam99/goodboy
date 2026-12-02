import { ShieldCheck } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';

const TRUST_COPY = "Sign-in is the provider's own. Your credentials never pass through the app.";

export const TrustNote = () => {
  return (
    <p className="flex items-start gap-2 text-meta text-muted-foreground">
      <ShieldCheck size={ICON_SIZE.row} aria-hidden className="mt-0.5 shrink-0" />
      <span>{TRUST_COPY}</span>
    </p>
  );
};
