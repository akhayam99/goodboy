import type { DetectedEditor } from './editor';

type Params = {
  readonly configured: string;
  readonly detected: ReadonlyArray<DetectedEditor>;
};

export const installedEditorOf = ({ configured, detected }: Params): DetectedEditor | null =>
  detected.find((editor) => editor.binary === configured) ?? detected[0] ?? null;
