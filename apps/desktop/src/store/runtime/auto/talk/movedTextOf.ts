import { joinDeliveryParts, type LeadDeliveryPart } from '@goodboy/core/auto';
import { redactSecrets } from '../../../../shared/utils/redactSecrets';

const SENT_NOW_PARTS: ReadonlyArray<string> = ['user', 'attachments'];

type Params = {
  readonly text: string;
  readonly parts: ReadonlyArray<LeadDeliveryPart> | null;
};

export const movedTextOf = ({ text, parts }: Params): string =>
  parts === null
    ? redactSecrets({ text })
    : joinDeliveryParts({
        parts: parts.map((part) =>
          SENT_NOW_PARTS.includes(part.name)
            ? part
            : { ...part, text: redactSecrets({ text: part.text }) },
        ),
      });
