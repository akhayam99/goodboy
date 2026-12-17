export type BatchNoteKeysParams = Readonly<{
  runId: string;
  requestId: string;
}>;

export const batchNoteKeysOf = ({ runId, requestId }: BatchNoteKeysParams) => ({
  notes: `refusal:${runId}:${requestId}:notes`,
  partial: `refusal:${runId}:${requestId}:partial`,
});
