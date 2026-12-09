export const m260ReportAskSections = `
ALTER TABLE meeting_reports ADD COLUMN ask TEXT NOT NULL DEFAULT '';
ALTER TABLE meeting_reports ADD COLUMN sections TEXT NOT NULL DEFAULT '[]'
  CHECK (json_valid(sections) AND json_type(sections) = 'array');
`;
