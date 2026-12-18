import type { VoiceArgShape, VoiceCatalogArg } from '../voiceTypes';

type Params = {
  readonly name: string;
  readonly shape: VoiceArgShape;
  readonly kind?: string;
  readonly choices?: ReadonlyArray<string>;
  readonly isOptional?: boolean;
};

export const toolArgOf = ({
  name,
  shape,
  kind = shape,
  choices = [],
  isOptional = false,
}: Params): VoiceCatalogArg => ({ name, kind, shape, isOptional, choices });
