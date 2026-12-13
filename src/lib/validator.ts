import { IMPACT_ORDER, PROJECT_TYPES, SLOTS, slotsFor, VAGUE_TERMS } from './slots';
import type { Gate, Impact, ProjectType, ProposedItem, Question, Review, ReviewItem } from './types';

export const MAX_QUESTIONS = 7;

// Curly -> straight quotes, 1:1 so character offsets stay valid.
const ascii = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Finds the quote verbatim (ignoring case and whitespace differences). */
export function locateQuote(original: string, quote: string): { start: number; end: number } | null {
  const words = ascii(quote).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const m = new RegExp(words.map(esc).join('\\s+'), 'i').exec(ascii(original));
  return m ? { start: m.index, end: m.index + m[0].length } : null;
}

export function findVague(text: string): string | null {
  return VAGUE_TERMS.find((t) => new RegExp(`\\b${esc(t)}\\b`, 'i').test(text)) ?? null;
}

const empty = (slotId: string): ReviewItem => ({ slotId, label: 'missing', quote: null, start: null, end: null, note: '' });

/** Doubt only ever moves an item toward Unclear or Missing. */
function verifyItem(original: string, p: ProposedItem): ReviewItem {
  const base = empty(p.slotId);
  base.note = typeof p.note === 'string' ? p.note : '';
  if (p.label !== 'confirmed' && p.label !== 'unclear') return base;
  if (!p.quote) return { ...base, demotedReason: 'No supporting quote given.' };
  const hit = locateQuote(original, p.quote);
  if (!hit) return { ...base, demotedReason: 'Quote not found in the original text.' };
  const quote = original.slice(hit.start, hit.end);
  const vague = findVague(quote);
  if (p.label === 'confirmed' && vague) {
    return { ...base, label: 'unclear', quote, ...hit, demotedReason: `"${vague}" is a vague word, not a specification.` };
  }
  return { ...base, label: p.label, quote, ...hit };
}

export function buildReview(original: string, proposed: ProposedItem[], rawType?: string): Review {
  const projectType: ProjectType =
    rawType === undefined ? 'website'
    : PROJECT_TYPES.includes(rawType as ProjectType) ? (rawType as ProjectType) : 'other_project';
  const active = slotsFor(projectType);
  const bySlot = new Map<string, ProposedItem>();
  for (const p of proposed) {
    if (p && active.some((s) => s.id === p.slotId) && !bySlot.has(p.slotId)) bySlot.set(p.slotId, p);
  }
  // One item per slot, always. A slot the model skipped is Missing.
  const items = active.map((s) => {
    const p = bySlot.get(s.id);
    return p ? verifyItem(original, p) : empty(s.id);
  });
// One phrase cannot settle two different decisions.
const used: ReviewItem[] = [];
for (const it of items) {
  if (it.label !== 'confirmed' || it.start === null || it.end === null) continue;
  const clash = used.find((u) => {
  const overlap = Math.min(it.end!, u.end!) - Math.max(it.start!, u.start!);
  const longer = Math.max(it.end! - it.start!, u.end! - u.start!);
  return overlap > 0 && overlap / longer >= 0.6;
});
  if (clash) {
    it.label = 'unclear';
    it.demotedReason = `Shares its quote with ${SLOTS.find((s) => s.id === clash.slotId)?.label}, so it is not settled separately.`;
  } else used.push(it);
}
  const impactOf = (id: string): Impact => SLOTS.find((s) => s.id === id)!.impact;
  const open = (impact: Impact) => items.filter((i) => i.label !== 'confirmed' && impactOf(i.slotId) === impact).map((i) => i.slotId);
  const gate = (blockers: string[]): Gate => ({ clear: blockers.length === 0, blockers });

  const questions: Question[] = items
    .filter((i) => i.label !== 'confirmed' && impactOf(i.slotId) !== 'deferrable')
    .sort((a, b) => IMPACT_ORDER.indexOf(impactOf(a.slotId)) - IMPACT_ORDER.indexOf(impactOf(b.slotId)))
    .slice(0, MAX_QUESTIONS)
    .map((i) => {
      const slot = SLOTS.find((s) => s.id === i.slotId)!;
      const text = i.label === 'unclear' && i.quote ? `You wrote "${i.quote}". ${slot.question}` : slot.question;
      return { slotId: i.slotId, text, impact: slot.impact };
    });

  return { items, projectType, gates: { quotable: gate(open('blocks_quote')), startable: gate(open('blocks_start')) }, questions };
}
