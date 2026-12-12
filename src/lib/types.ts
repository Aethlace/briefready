export type Label = 'confirmed' | 'unclear' | 'missing';
export type Impact = 'blocks_quote' | 'blocks_start' | 'shapes_scope' | 'deferrable';
export type ProjectType = 'website' | 'other_project' | 'ongoing_role';

export interface SlotDef {
  id: string;
  label: string;
  group: 'universal' | 'website';
  impact: Impact;
  question: string;
}

/** What the AI proposes for one slot. Untrusted until validated. */
export interface ProposedItem {
  slotId: string;
  label: Label;
  quote: string | null;
  note?: string;
}

export interface ReviewItem {
  slotId: string;
  label: Label;
  quote: string | null;
  start: number | null; // character offsets in the original text (for highlighting)
  end: number | null;
  note: string;
  demotedReason?: string;
}

export interface Gate {
  clear: boolean;
  blockers: string[]; // slot ids still open
}

export interface Question {
  slotId: string;
  text: string;
  impact: Impact;
}

export interface Review {
  items: ReviewItem[];
  gates: { quotable: Gate; startable: Gate };
  questions: Question[];
  projectType: ProjectType;
}
