import type { Impact, ProjectType, SlotDef } from './types';

// Hand-written decision slots. Edit freely: this file IS the "how much detail is enough" rule.
export const SLOTS: SlotDef[] = [
  // Universal
  { id: 'deliverable', label: 'Deliverable', group: 'universal', impact: 'blocks_quote', question: 'Who will provide any material or access needed to start, and by when?' },
  { id: 'deadline', label: 'Deadline', group: 'universal', impact: 'blocks_quote', question: 'What is the date you need this by, and is it fixed or flexible?' },
  { id: 'budget', label: 'Budget', group: 'universal', impact: 'blocks_quote', question: 'What budget range do you have in mind?' },
  { id: 'done', label: 'Definition of done', group: 'universal', impact: 'blocks_quote', question: 'How will we know the project is finished and successful?' },
  { id: 'content_owner', label: 'Content owner', group: 'universal', impact: 'blocks_start', question: 'Who will provide the text, images and logo, and by when?' },
  { id: 'approver', label: 'Approver', group: 'universal', impact: 'blocks_start', question: 'Who gives the final approval on your side?' },
  { id: 'goal', label: 'Goal', group: 'universal', impact: 'shapes_scope', question: 'What should this achieve for your business?' },
  { id: 'audience', label: 'Audience', group: 'universal', impact: 'shapes_scope', question: 'Who is it for?' },
  // Website
  { id: 'pages', label: 'Pages', group: 'website', impact: 'blocks_quote', question: 'Roughly how many pages, and which ones (e.g. Home, About, Contact)?' },
  { id: 'features', label: 'Features', group: 'website', impact: 'blocks_quote', question: 'What must the site be able to do (contact form, bookings, payments, login)?' },
  { id: 'domain_hosting', label: 'Domain and hosting', group: 'website', impact: 'blocks_start', question: 'Do you already have a domain and hosting, or should that be set up?' },
  { id: 'platform', label: 'Platform / CMS', group: 'website', impact: 'shapes_scope', question: 'Do you need to edit content yourself later, or is a fixed site fine?' },
  { id: 'integrations', label: 'Integrations', group: 'website', impact: 'shapes_scope', question: 'Does it need to connect to any existing tools (email, CRM, payments)?' },
  { id: 'style', label: 'Style direction', group: 'website', impact: 'deferrable', question: 'Are there sites you like the look of?' },
];

// A Confirmed item whose quote contains one of these is forced to Unclear.
export const VAGUE_TERMS = [
  'modern', 'simple', 'clean', 'nice', 'sleek', 'professional', 'good', 'beautiful', 'user-friendly',
  'quickly', 'quick', 'fast', 'asap', 'soon', 'urgent', 'urgently', 'as soon as possible',
  'cheap', 'affordable', 'reasonable', 'some', 'a few', 'etc', 'and so on',
];

// Question order: ask what blocks a quote first, deferrable never gets asked.
export const IMPACT_ORDER: Impact[] = ['blocks_quote', 'blocks_start', 'shapes_scope'];
export const PROJECT_TYPES: ProjectType[] = ['website', 'other_project', 'ongoing_role'];
// Website slots only apply to website projects.
export const slotsFor = (type: ProjectType): SlotDef[] =>
  type === 'website' ? SLOTS : SLOTS.filter((s) => s.group === 'universal');