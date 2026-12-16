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
};

export type VoiceScreen = {
  readonly place: string;
  readonly titles: ReadonlyArray<string>;
};

export type VoicePromptInput = {
  readonly catalog: ReadonlyArray<VoiceCatalogEntry>;
  readonly screen: VoiceScreen;
  readonly utterance: string;
  readonly language: string | null;
};

export type VoiceStepRef = `step${number}`;

export type VoicePlanArg =
  string | number | { readonly spoken: string } | { readonly from: VoiceStepRef };

export type VoiceArgCheck =
  | { readonly kind: 'ok'; readonly value: VoicePlanArg }
  | { readonly kind: 'invalid'; readonly error: string };

export type VoicePlanStep = {
  readonly command: string;
  readonly args: { readonly [name: string]: VoicePlanArg };
};

export type VoiceAnswer =
  | { readonly kind: 'plan'; readonly steps: ReadonlyArray<VoicePlanStep> }
  | { readonly kind: 'clarify'; readonly question: string }
  | { readonly kind: 'notUnderstood' };

export type VoiceParsed = VoiceAnswer | { readonly kind: 'invalid'; readonly error: string };

export type VoicePrompt = {
  readonly systemPrompt: string;
  readonly userMessage: string;
};

export type VoiceCompleteParams = {
  readonly prompt: VoicePrompt;
};

export type VoiceComplete = (params: VoiceCompleteParams) => Promise<string>;
