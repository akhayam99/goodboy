import type { FigmaReadFailure } from './figmaReadFailure';

type Params = {
  readonly reason: FigmaReadFailure;
};

const TEXT: Record<FigmaReadFailure, string> = {
  not_signed_in: "This frame wasn't read because you're not signed in to Figma.",
  no_access: "This frame wasn't read because your Figma account has no access to the file.",
  network: "This frame wasn't read because figma.com didn't answer.",
  unreadable: 'Nothing could be read from this frame.',
  not_saved: "The frame was read but didn't save to the session.",
};

export const figmaReadFailureText = ({ reason }: Params): string => TEXT[reason];
