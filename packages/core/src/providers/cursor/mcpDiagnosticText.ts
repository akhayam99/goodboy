type Params = {
  readonly type: string | undefined;
  readonly value: unknown;
};

type RecordOf = Record<string, unknown>;

type ValueParams = {
  readonly value: unknown;
};

const DIAGNOSTIC_ARGS = ['providerIdentifier', 'serverName', 'server', 'toolName'] as const;

const diagnosticRecordOf = ({ value }: ValueParams): RecordOf | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : null;

const diagnosticFieldText = ({ value }: ValueParams): string => {
  if (value === undefined || value === null) {
    return '';
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
};

type ArgsParams = {
  readonly args: unknown;
};

const diagnosticNamesOf = ({ args }: ArgsParams): string => {
  const record = diagnosticRecordOf({ value: args });
  if (record === null) {
    return '';
  }
  const picked: RecordOf = {};
  for (const key of DIAGNOSTIC_ARGS) {
    if (typeof record[key] === 'string') {
      picked[key] = record[key];
    }
  }
  return JSON.stringify(picked);
};

type ToolCallParams = {
  readonly line: RecordOf;
};

const toolCallText = ({ line }: ToolCallParams): string => {
  const call = diagnosticRecordOf({ value: line.tool_call });
  if (call === null) {
    return diagnosticFieldText({ value: line.result });
  }
  return Object.entries(call)
    .filter(([name]) => /mcp/i.test(name))
    .flatMap(([, variant]) => {
      const record = diagnosticRecordOf({ value: variant });
      return record === null
        ? []
        : [diagnosticFieldText({ value: record.result }), diagnosticNamesOf({ args: record.args })];
    })
    .join('\n');
};

export const mcpDiagnosticText = ({ type, value }: Params): string => {
  const line = diagnosticRecordOf({ value });
  if (line === null || type === undefined) {
    return '';
  }
  if (type === 'tool_call') {
    return toolCallText({ line });
  }
  if (type === 'error' || (type === 'result' && line.is_error === true)) {
    return diagnosticFieldText({ value: line.result ?? line.error ?? line.message });
  }
  return '';
};
