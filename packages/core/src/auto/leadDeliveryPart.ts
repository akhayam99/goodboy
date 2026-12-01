export type LeadDeliveryPart = Readonly<{
  name: string;
  text: string;
}>;

type JoinPartsParams = {
  readonly parts: ReadonlyArray<LeadDeliveryPart>;
};

export const joinDeliveryParts = ({ parts }: JoinPartsParams): string =>
  parts
    .map((part) => part.text)
    .filter((text) => text !== '')
    .join('\n\n');
