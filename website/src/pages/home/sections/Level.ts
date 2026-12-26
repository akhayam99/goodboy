export type LevelAnswer = 'ask' | 'unsure' | 'go' | 'you';

export type Level = {
  readonly name: string;
  readonly text: string;
  readonly answers: readonly LevelAnswer[];
};
