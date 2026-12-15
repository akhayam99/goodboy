import { SPINE_GUTTER_PX } from './spineLayout';

export type SpineDayRuleProps = {
  readonly label: string;
};

export const SpineDayRule = ({ label }: SpineDayRuleProps) => (
  <li data-spine-day="" className="flex h-8 items-center gap-x-tight">
    <span aria-hidden className="shrink-0" style={{ width: SPINE_GUTTER_PX }} />
    <span className="shrink-0 text-meta text-muted-foreground">{label}</span>
    <span aria-hidden className="h-px min-w-0 flex-1 bg-border-soft" />
  </li>
);
