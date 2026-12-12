import { useState } from 'react';
import type { ReactNode } from 'react';
import { buildBrief, buildMessage } from './lib/brief';
import { SLOTS } from './lib/slots';
import { buildReview } from './lib/validator';
import type { Impact, Label, ProposedItem, Review } from './lib/types';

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
const EXAMPLE =
  "Hi, I need a modern website for my bakery, quickly. It should have online ordering and look clean. My budget is around 500 USD. I'll send the photos later.";
const slotName = (id: string) => SLOTS.find((s) => s.id === id)?.label ?? id;
type Tab = 'review' | 'questions' | 'brief';

export default function App() {
  const [text, setText] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('review');
  const [brief, setBrief] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState('');

  async function analyse() {
    setLoading(true);
    setError('');
    try {
      const r = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await r.json().catch(() => ({ error: 'The server had a problem. Try again.' }));
      if (!r.ok) throw new Error(data.error ?? 'Something went wrong.');
      const rev = buildReview(text, data.items as ProposedItem[], data.projectType);
      setReview(rev);
      setBrief(buildBrief(rev));
      setMessage(buildMessage(rev));
      setTab('review');
      setActive(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  async function copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(''), 1500);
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

  function select(slotId: string) {
    setActive(slotId);
    document.getElementById(`m-${slotId}`)?.scrollIntoView({ block: 'center' });
  }

  function annotated(rev: Review): ReactNode[] {
    const marks = rev.items.filter((i) => i.start !== null && i.end !== null).sort((a, b) => a.start! - b.start!);
    const out: ReactNode[] = [];
    let pos = 0;
    for (const m of marks) {
      if (m.start! < pos) continue;
      out.push(text.slice(pos, m.start!));
      out.push(
        <mark
          key={m.slotId}
          id={`m-${m.slotId}`}
          className={`mk ${m.label}${active === m.slotId ? ' on' : ''}`}
          tabIndex={0}
          title={`${slotName(m.slotId)}: ${LABELS[m.label].text}`}
          onClick={() => setActive(m.slotId)}
          onKeyDown={(e) => e.key === 'Enter' && setActive(m.slotId)}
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

  const gate = (name: string, g: Review['gates']['quotable']) => (
    <div className={`gate ${g.clear ? 'clear' : 'open'}`}>
      <strong>{name}: {g.clear ? 'clear' : `${g.blockers.length} open`}</strong>
      {!g.clear && <span>{g.blockers.map(slotName).join(', ')}</span>}
    </div>
  );

  return (
    <div className="app">
      <header>
        <h1>BriefReady</h1>
        <p>Paste a client request. See what was actually said, and what still has to be asked.</p>
      </header>

      <main>
        <section className="pane" aria-label="Client request">
          <h2>Client request</h2>
          {!review ? (
            <>
              <textarea
                value={text}
                maxLength={4000}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste the message or email from your client here."
                aria-label="Client request text"
              />
              <div className="row">
                <button className="primary" disabled={loading || !text.trim()} onClick={analyse}>
                  {loading ? 'Analysing…' : 'Analyse request'}
                </button>
                <button onClick={() => setText(EXAMPLE)}>Use an example</button>
              </div>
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

        <section className="pane" aria-label="Review">
          {!review ? (
            <p className="empty">The review appears here: each point labelled Confirmed, Unclear or Missing, with the client’s own words as proof.</p>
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
  <p className="notice" role="note">
    Website-specific questions are hidden because this doesn’t look like a website project.
  </p>
)}
              {tab === 'review' && (
                <>
                  <div className="gates">{gate('Quotable', review.gates.quotable)}{gate('Startable', review.gates.startable)}</div>
                  {(['confirmed', 'unclear', 'missing'] as Label[]).map((l) => {
                    const items = review.items.filter((i) => i.label === l);
                    return items.length ? (
                      <div key={l}>
                        <h3 className={l}>{LABELS[l].icon} {LABELS[l].text} ({items.length})</h3>
                        <ul className="items">
                          {items.map((i) => (
                            <li key={i.slotId}>
                              <button className={active === i.slotId ? 'on' : ''} onClick={() => select(i.slotId)}>
                                <span>{slotName(i.slotId)}</span>
                                {i.quote && <q>{i.quote}</q>}
                                {i.demotedReason && <small>{i.demotedReason}</small>}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null;
                  })}
                </>
              )}

              {tab === 'questions' && (
                <>
                  <ul className="qs">
                    {review.questions.map((q) => (
                      <li key={q.slotId}><small>{IMPACT[q.impact]}</small>{q.text}</li>
                    ))}
                  </ul>
                  <label htmlFor="msg">Message to send (editable)</label>
                  <textarea id="msg" value={message} onChange={(e) => setMessage(e.target.value)} />
                  <div className="row"><button className="primary" onClick={() => copy('msg', message)}>{copied === 'msg' ? 'Copied' : 'Copy message'}</button></div>
                </>
              )}

              {tab === 'brief' && (
                <>
                  <label htmlFor="brief">Brief (editable)</label>
                  <textarea id="brief" className="tall" value={brief} onChange={(e) => setBrief(e.target.value)} />
                  <div className="row">
                    <button className="primary" onClick={() => copy('brief', brief)}>{copied === 'brief' ? 'Copied' : 'Copy brief'}</button>
                    <button onClick={download}>Download Markdown</button>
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
