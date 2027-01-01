import { ScrollFade } from '@goodboy/ui';
import type { BrowserLendAsk } from '../../../../store/slices/browser-lend/types';
import { MAX_ASK_FIELDS, askCauseTextOf, moreFieldsTextOf } from '../../lendWords';

type Props = {
  readonly ask: BrowserLendAsk;
};

export const BrowserLendAskDetails = ({ ask }: Props) => {
  const shown = ask.fields.slice(0, MAX_ASK_FIELDS);
  const hidden = ask.fields.length - shown.length + ask.moreFields;
  return (
    <div data-browser-ask-details="" className="flex min-w-0 flex-col gap-tight text-meta">
      {ask.because === null ? null : (
        <p data-browser-ask-cause="" className="min-w-0 wrap-anywhere text-muted-foreground">
          {askCauseTextOf({ because: ask.because })}
        </p>
      )}
      {(ask.text ?? '').trim() === '' ? null : (
        <ScrollFade className="max-h-24 rounded-md bg-subtle" isPageScroller={false}>
          <p
            data-browser-ask-text=""
            className="whitespace-pre-wrap break-words p-default text-foreground"
          >
            {ask.text}
          </p>
        </ScrollFade>
      )}
      {shown.length === 0 ? null : (
        <dl className="flex min-w-0 flex-col gap-0.5">
          {shown.map((field, index) => (
            <div key={`${index}:${field.label}`} className="flex min-w-0 gap-tight">
              <dt className="shrink-0 text-muted-foreground">{field.label}</dt>
              <dd className="min-w-0 truncate text-foreground">{field.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {hidden > 0 ? (
        <span className="text-muted-foreground">{moreFieldsTextOf({ count: hidden })}</span>
      ) : null}
    </div>
  );
};
