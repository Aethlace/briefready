import { useState } from 'react';
import type { ReactNode } from 'react';
import { buildBrief, buildMessage } from './lib/brief';
import { SAMPLES } from './lib/samples';
import { SLOT_HELP, SLOTS, TERM_HELP } from './lib/slots';
import { buildReview } from './lib/validator';
import type { Impact, Label, ProposedItem, Review, ReviewItem } from './lib/types';

const LABELS: Record<Label, { text: string; icon: string }> = {
  confirmed: { text: 'Confirmed', icon: '✓' },
  unclear: { text: 'Unclear', icon: '?' },
  missing: { text: 'Missing', icon: '–' },
};
const IMPACT: Record<Impact, string> = {
  blocks_quote: 'Needed to quote',
  blocks_start: 'Needed to start',
  shapes_scope: 'Shapes the scope',
  deferrable: 'Can wait',
};
const MAX = 4000;
const slotName = (id: string) => SLOTS.find((s) => s.id === id)?.label ?? id;
const jump = (id: string) => setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'nearest' }), 0);
type Tab = 'review' | 'questions' | 'brief';

// Real button, not hover-only: works on touch and keyboard. Escape closes it.
function Info({ term }: { term: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="info">
      <button
        type="button"
        className="ibtn"
        aria-expanded={open}
        aria-label={`What does ${term} mean?`}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      >
        i
      </button>
      {open && <small className="tip" role="note">{TERM_HELP[term]}</small>}
    </span>
  );
}

export default function App() {
  const [text, setText] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('review');
  const [brief, setBrief] = useState('');
  const [message, setMessage] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [copied, setCopied] = useState('');

  async function analyse() {
    setLoading(true);
    setError('');
    setReview(null);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 40000);
    try {
      const r = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: ctrl.signal,
      });
      const data = await r.json().catch(() => ({ error: 'The server had a problem. Try again.' }));
      if (!r.ok) throw new Error(data.error ?? 'Something went wrong.');
      const rev = buildReview(text, data.items as ProposedItem[], data.projectType);
      setReview(rev);
      setBrief(buildBrief(rev));
      setMessage(buildMessage(rev));
      setPicked(rev.questions.map((q) => q.slotId));
      setOpenIds([]);
      setTab('review');
      setActive(null);
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === 'AbortError'
          ? 'This is taking too long. Please try again in a moment.'
          : e instanceof Error ? e.message : 'Something went wrong.',
      );
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }

  async function copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setError('Copy failed. Select the text and copy it by hand.');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([brief], { type: 'text/markdown' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'project-brief.md';
    a.click();
    URL.revokeObjectURL(url);
  }

  // Unticking a question rebuilds the message (this replaces manual edits to it).
  function togglePick(id: string) {
    if (!review) return;
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    setPicked(next);
    setMessage(buildMessage({ ...review, questions: review.questions.filter((q) => next.includes(q.slotId)) }));
  }

  function annotated(rev: Review): ReactNode[] {
    const marks = rev.items.filter((i) => i.start !== null && i.end !== null).sort((a, b) => a.start! - b.start!);
    const out: ReactNode[] = [];
    let pos = 0;
    for (const m of marks) {
      if (m.start! < pos) continue;
      out.push(text.slice(pos, m.start!));
      const pick = () => { setActive(m.slotId); setTab('review'); jump(`i-${m.slotId}`); };
      out.push(
        <mark
          key={m.slotId}
          id={`m-${m.slotId}`}
          className={`mk ${m.label}${active === m.slotId ? ' on' : ''}`}
          tabIndex={0}
          title={`${slotName(m.slotId)}: ${LABELS[m.label].text}`}
          onClick={pick}
          onKeyDown={(e) => e.key === 'Enter' && pick()}
        >
          {text.slice(m.start!, m.end!)}
          <sup>{LABELS[m.label].icon}</sup>
        </mark>,
      );
      pos = m.end!;
    }
    out.push(text.slice(pos));
    return out;
  }

  const gate = (name: string, key: string, g: Review['gates']['quotable']) => (
    <div className={`gate ${g.clear ? 'clear' : 'open'}`}>
      <strong>{name}: {g.clear ? 'clear' : `${g.blockers.length} open`} <Info term={key} /></strong>
      {!g.clear && <span>{g.blockers.map(slotName).join(', ')}</span>}
    </div>
  );

  const renderItem = (i: ReviewItem) => {
    const help = SLOT_HELP[i.slotId];
    const isOpen = openIds.includes(i.slotId);
    if (i.label === 'missing') {
      return (
        <li key={i.slotId} id={`i-${i.slotId}`} className="card missing">
          <button className="head" aria-expanded={isOpen} onClick={() => setOpenIds(isOpen ? openIds.filter((x) => x !== i.slotId) : [...openIds, i.slotId])}>
            <span>{slotName(i.slotId)}</span>
            <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
          </button>
          {isOpen && (
            <div className="more">
              {i.demotedReason && <p className="warn">{i.demotedReason}</p>}
              <p><b>Why it matters:</b> {help?.why}</p>
              <p><b>A clear answer:</b> {help?.clear}</p>
              <p><b>To ask:</b> {SLOTS.find((s) => s.id === i.slotId)?.question}</p>
            </div>
          )}
        </li>
      );
    }
    return (
      <li key={i.slotId} id={`i-${i.slotId}`} className={`card ${i.label}${active === i.slotId ? ' on' : ''}`}>
        <button
          className="head"
          onClick={() => { setActive(i.slotId); jump(`m-${i.slotId}`); }}
        >
          <span>{slotName(i.slotId)}</span>
          {i.quote && <q>{i.quote}</q>}
        </button>
        <div className="more">
          {i.label === 'confirmed' ? (
            <p><b>Why it matters:</b> {help?.why}</p>
          ) : (
            <>
              <p><b>Why unclear:</b> {i.demotedReason ?? (i.note ? `AI note: ${i.note}` : 'The wording leaves room for different readings.')}</p>
              <p><b>A clear answer:</b> {help?.clear}</p>
            </>
          )}
        </div>
      </li>
    );
  };

  const count = (l: Label) => review?.items.filter((i) => i.label === l).length ?? 0;

  return (
    <div className="app">
      <header>
        <h1>BriefReady</h1>
        <p>Paste a client request. See what was actually said, and what still has to be asked.</p>
        <details className="how">
          <summary>How it works</summary>
          <ol>
            <li><b>Paste</b> the client’s message.</li>
            <li><b>Review</b> what is confirmed, unclear or missing, each point backed by the client’s own words.</li>
            <li><b>Send</b> a short list of questions, and copy an editable brief.</li>
          </ol>
          <p>A point only counts as Confirmed when its quote is found word for word in the request.</p>
        </details>
      </header>

      <main>
        <section className="pane" aria-label="Client request">
          <h2>Client request</h2>
          {!review ? (
            <>
              <textarea
                value={text}
                maxLength={MAX}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the message or email from your client here."
                aria-label="Client request text"
              />
              <div className="meta"><span>{text.length} / {MAX}</span></div>
              <div className="row">
                <button className="primary" disabled={loading || !text.trim()} onClick={analyse}>
                  {loading ? 'Analysing…' : 'Analyse request'}
                </button>
              </div>
              <div className="samples">
                <span>Try an example:</span>
                {SAMPLES.map((s) => (
                  <button key={s.name} onClick={() => setText(s.text)}>{s.name}</button>
                ))}
              </div>
              <p className="trust">No account needed. Your text is not stored by this app.</p>
            </>
          ) : (
            <>
              <div className="doc">{annotated(review)}</div>
              <div className="row">
                <button onClick={() => { setReview(null); setActive(null); }}>Edit request</button>
              </div>
            </>
          )}
          {error && <p className="error" role="alert">{error}</p>}
        </section>

        <section className="pane" aria-label="Review" aria-live="polite">
          {loading ? (
            <div className="loading">
              <p>Reading the request, then checking every quote against your text…</p>
              <div className="sk" /><div className="sk" /><div className="sk short" />
            </div>
          ) : !review ? (
            <div className="empty">
              <h2>Ready to start?</h2>
              <p>Paste a request or try an example. You will get:</p>
              <ul>
                <li>Every point labelled Confirmed, Unclear or Missing</li>
                <li>The client’s exact words as proof</li>
                <li>Short questions to send, and an editable brief</li>
              </ul>
            </div>
          ) : (
            <>
              <div className="tabs" role="tablist">
                {(['review', 'questions', 'brief'] as Tab[]).map((t) => (
                  <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'sel' : ''} onClick={() => setTab(t)}>
                    {t === 'review' ? 'Review' : t === 'questions' ? `Questions (${review.questions.length})` : 'Brief'}
                  </button>
                ))}
              </div>
              {review.projectType === 'ongoing_role' && (
                <p className="notice" role="note">
                  This looks like an ongoing role, not a one-off project. BriefReady is built for one-off projects, so questions such as deadline and definition of done may not fit.
                </p>
              )}
              {review.projectType === 'other_project' && (
                <p className="notice" role="note">Website-specific questions are hidden because this doesn’t look like a website project.</p>
              )}

              {tab === 'review' && (
                <>
                  <div className="summary">
                    {(['confirmed', 'unclear', 'missing'] as Label[]).map((l) => (
                      <span key={l} className={l}>{LABELS[l].icon} {count(l)} {LABELS[l].text}</span>
                    ))}
                  </div>
                  <div className="gates">{gate('Quotable', 'quotable', review.gates.quotable)}{gate('Startable', 'startable', review.gates.startable)}</div>
                  {(['confirmed', 'unclear', 'missing'] as Label[]).map((l) => {
                    const items = review.items.filter((i) => i.label === l);
                    return items.length ? (
                      <div key={l}>
                        <h3 className={l}>{LABELS[l].icon} {LABELS[l].text} ({items.length}) <Info term={l} /></h3>
                        <ul className="items">{items.map(renderItem)}</ul>
                      </div>
                    ) : null;
                  })}
                </>
              )}

              {tab === 'questions' && (
                <>
                  <ul className="qs">
                    {review.questions.map((q) => (
                      <li key={q.slotId}>
                        <label className="q">
                          <input type="checkbox" checked={picked.includes(q.slotId)} onChange={() => togglePick(q.slotId)} />
                          <span><small>{IMPACT[q.impact]}</small>{q.text}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <label htmlFor="msg">Message to send (editable)</label>
                  <textarea id="msg" value={message} onChange={(e) => setMessage(e.target.value)} />
                  <div className="row">
                    <button className="primary" onClick={() => copy('msg', message)}>Copy message</button>
                    {copied === 'msg' && <span className="ok" role="status">✓ Copied to clipboard</span>}
                  </div>
                </>
              )}

              {tab === 'brief' && (
                <>
                  <label htmlFor="brief">Brief (editable)</label>
                  <textarea id="brief" className="tall" value={brief} onChange={(e) => setBrief(e.target.value)} />
                  <div className="row">
                    <button className="primary" onClick={() => copy('brief', brief)}>Copy brief</button>
                    <button onClick={download}>Download Markdown</button>
                    {copied === 'brief' && <span className="ok" role="status">✓ Copied to clipboard</span>}
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </main>

      <footer>
        The AI proposes and you decide. Your pasted text is sent to an AI provider (Google Gemini) for analysis and is not stored by this app. Remove personal details before pasting.
      </footer>
    </div>
  );
}