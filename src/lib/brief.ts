import { SLOTS } from './slots';
import type { Review } from './types';

const name = (id: string) => SLOTS.find((s) => s.id === id)?.label ?? id;
// Slots that read naturally as a build checklist.
const CHECKLIST = new Set(['deliverable', 'pages', 'features', 'integrations', 'domain_hosting']);

/** Template-built from Confirmed items only. Nothing here is free-generated. */
export function buildBrief(review: Review): string {
  const confirmed = review.items.filter((i) => i.label === 'confirmed');
  const open = review.items.filter((i) => i.label !== 'confirmed');
  const checks = confirmed.filter((i) => CHECKLIST.has(i.slotId));
  return [
    '# Project brief (draft)',
    '',
    '_Built only from what the client wrote. Everything else is marked To be confirmed._',
    '',
    '## Confirmed by the client',
    ...(confirmed.length ? confirmed.map((i) => `- **${name(i.slotId)}:** "${i.quote}"`) : ['- Nothing confirmed yet.']),
    '',
    '## Deliverables checklist',
    ...(checks.length ? checks.map((i) => `- [ ] ${name(i.slotId)}: ${i.quote}`) : ['- To be confirmed']),
    '',
    '## To be confirmed',
    ...open.map((i) => `- ${name(i.slotId)}${i.label === 'unclear' && i.quote ? ` (client wrote "${i.quote}")` : ''}`),
  ].join('\n');
}

export function buildMessage(review: Review): string {
  if (!review.questions.length) return 'Thanks for the details. I have what I need for now and will come back to you shortly.';
  return [
    'Hi, thanks for the details. To give you an accurate quote and timeline, a few quick questions:',
    '',
    ...review.questions.map((q, n) => `${n + 1}. ${q.text}`),
    '',
    'Short answers are fine. If you are unsure about any of them, tell me and we can decide together.',
  ].join('\n');
}
