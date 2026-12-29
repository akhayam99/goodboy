import { DocumentScene } from './DocumentScene';

export const DOCUMENTS_READING_SCENES = {
  'document-change': () => <DocumentScene subject="change" place="panel" />,
  'document-plan': () => <DocumentScene subject="plan" place="panel" />,
  'document-plan-page': () => <DocumentScene subject="plan" place="page" />,
  'document-review': () => <DocumentScene subject="review" place="panel" />,
  'document-review-page': () => <DocumentScene subject="review" place="page" />,
  'document-summary': () => <DocumentScene subject="summary" place="panel" />,
  'document-table': () => <DocumentScene subject="table" place="panel" />,
  'document-table-page': () => <DocumentScene subject="table" place="page" />,
};
