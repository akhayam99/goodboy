export type WarmStartArgs = {
  readonly providerId: string;
  readonly model?: string;
  readonly effort?: string | null;
  readonly systemPrompt: string;
};

export type WarmStarts = Map<string, WarmStartArgs>;
