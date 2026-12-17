export type LeadEvalMetrics = Readonly<{
  refusals: number;
  turnsToFirstAgent: number | null;
  handoffs: number | null;
  reAsks: number | null;
}>;

export type LeadEvalProbeResult = Readonly<{
  failures: ReadonlyArray<string>;
  metrics: Partial<LeadEvalMetrics>;
}>;
