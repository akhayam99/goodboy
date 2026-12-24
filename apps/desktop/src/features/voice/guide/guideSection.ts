export type GuideSection = {
  readonly source: 'guide' | 'feature';
  readonly chapterId: string;
  readonly page: string;
  readonly heading: string;
  readonly text: string;
};
