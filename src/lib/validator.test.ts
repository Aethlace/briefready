import { describe, expect, it } from 'vitest';
import { buildReview } from './validator';

const text = 'Build a modern website quickly';
const get = (r: ReturnType<typeof buildReview>, id: string) => r.items.find((i) => i.slotId === id)!;

describe('buildReview', () => {
  it('hides website slots for non-website requests', () => {
  const r = buildReview(text, [], 'ongoing_role');
  expect(r.items.some((i) => i.slotId === 'pages')).toBe(false);
});
it('does not let one phrase settle two slots', () => {
  const t = 'Find creators for our niche in instagram';
  const r = buildReview(t, [
    { slotId: 'goal', label: 'confirmed', quote: 'Find creators for our niche in instagram' },
    { slotId: 'audience', label: 'confirmed', quote: 'creators for our niche in instagram' },
  ], 'other_project');
  expect(get(r, 'goal').label).toBe('confirmed');
  expect(get(r, 'audience').label).toBe('unclear');
});

it('allows a short quote inside a longer one when slots differ', () => {
  const t = 'We need a 5-page website: Home, Services and Contact';
  const r = buildReview(t, [
    { slotId: 'deliverable', label: 'confirmed', quote: 'website' },
    { slotId: 'pages', label: 'confirmed', quote: '5-page website: Home, Services and Contact' },
  ], 'website');
  expect(get(r, 'deliverable').label).toBe('confirmed');
  expect(get(r, 'pages').label).toBe('confirmed');
});
  it('keeps a verbatim confirmed quote and locates it', () => {
    const r = buildReview(text, [{ slotId: 'deliverable', label: 'confirmed', quote: 'website' }]);
    expect(get(r, 'deliverable')).toMatchObject({ label: 'confirmed', start: 15, end: 22 });
  });
  it('demotes an invented quote to missing', () => {
    const r = buildReview(text, [{ slotId: 'features', label: 'confirmed', quote: 'online payments' }]);
    expect(get(r, 'features').label).toBe('missing');
  });
  it('forces a vague confirmed item to unclear', () => {
    const r = buildReview(text, [{ slotId: 'deadline', label: 'confirmed', quote: 'quickly' }]);
    expect(get(r, 'deadline').label).toBe('unclear');
  });
  it('treats skipped slots as missing and keeps the quote gate open', () => {
    const r = buildReview(text, []);
    expect(r.gates.quotable.clear).toBe(false);
    expect(r.questions.length).toBeLessThanOrEqual(7);
  });
});
