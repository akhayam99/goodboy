import { LeadLiveRowScene } from './c01/LeadLiveRowScene';

export const U25_C01_LEAD_LIVE_SCENES = {
  'lead-live-deciding': () => <LeadLiveRowScene states={['deciding']} />,
  'lead-live-thinking': () => <LeadLiveRowScene states={['thinking']} />,
  'lead-live-reading': () => <LeadLiveRowScene states={['reading']} />,
  'lead-live-running': () => <LeadLiveRowScene states={['running']} />,
  'lead-live-waiting': () => <LeadLiveRowScene states={['waiting']} />,
  'lead-live-rows': () => (
    <LeadLiveRowScene states={['deciding', 'thinking', 'reading', 'running', 'waiting']} />
  ),
};
