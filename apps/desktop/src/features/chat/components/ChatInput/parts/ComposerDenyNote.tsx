const DENIES_BY_MESSAGE = 'Your message will deny this, with your text as the reason.';

type Props = {
  readonly isShown: boolean;
};

export const ComposerDenyNote = ({ isShown }: Props) =>
  isShown ? (
    <p role="status" className="px-default pt-2 text-meta text-muted-foreground">
      {DENIES_BY_MESSAGE}
    </p>
  ) : null;
