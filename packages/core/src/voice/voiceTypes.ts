export type VoiceArgShape = 'object' | 'text' | 'number' | 'choice';

export type VoiceCatalogArg = {
  readonly name: string;
  readonly kind: string;
  readonly shape: VoiceArgShape;
  readonly isOptional: boolean;
  readonly choices: ReadonlyArray<string>;
  readonly choiceLabels?: ReadonlyArray<string>;
};

export type VoiceCatalogEntry = {
  readonly id: string;
  readonly args: ReadonlyArray<VoiceCatalogArg>;
  readonly description: string;
  readonly isNear?: boolean;
};

export type VoiceScreen = {
  readonly place: string;
  readonly titles: ReadonlyArray<string>;
};

export type VoiceContextFocus = {
  readonly kind: string;
  readonly label: string;
};

type VoiceContextAsked = {
  readonly question: string;
  readonly options: ReadonlyArray<string>;
  readonly picked: string | null;
};

export type VoiceContextTurn = {
  readonly said: string;
  readonly headline: string;
  readonly outcome: string;
  readonly at?: string;
  readonly steps?: ReadonlyArray<string>;
  readonly reads?: ReadonlyArray<string>;
  readonly answer?: string;
  readonly asked?: VoiceContextAsked;
  readonly isTainted?: boolean;
  readonly rows?: ReadonlyArray<{ readonly label: string }>;
  readonly tools?: ReadonlyArray<string>;
};

export type VoiceContext = {
  readonly now?: string;
  readonly summary: string;
  readonly focus: ReadonlyArray<VoiceContextFocus>;
  readonly turns: ReadonlyArray<VoiceContextTurn>;
};

export type VoiceStepRef = `step${number}`;

export type VoicePlanArg =
  | string
  | number
  | { readonly spoken: string }
  | { readonly from: VoiceStepRef }
  | { readonly handle: string };

export type VoiceArgCheck =
  | { readonly kind: 'ok'; readonly value: VoicePlanArg }
  | { readonly kind: 'invalid'; readonly error: string };

export type VoicePrompt = {
  readonly systemPrompt: string;
  readonly userMessage: string;
  readonly followUp?: string;
};

export type VoiceCompleteParams = {
  readonly prompt: VoicePrompt;
};

export type VoiceComplete = (params: VoiceCompleteParams) => Promise<string>;
