export type LeadDeliveryPart = Readonly<{
  name: string;
  text: string;
  resumedText?: string;
}>;

type JoinPartsParams = {
  readonly parts: ReadonlyArray<LeadDeliveryPart>;
  readonly isResumed?: boolean;
};

export const joinDeliveryParts = ({ parts, isResumed = false }: JoinPartsParams): string =>
  parts
    .map((part) => (isResumed ? (part.resumedText ?? part.text) : part.text))
    .filter((text) => text !== '')
    .join('\n\n');
