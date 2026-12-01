"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { SOURCE_LABEL, type EvidenceSource } from "@/convex/renewedMind/pure";
import { CrisisNotice } from "@/core/safety/CrisisNotice";
import { Btn, Card, ErrorNote, Field, Note, PageTitle, Spinner, timeAgo, useAction } from "@/core/ui";
import { RichTextarea } from "@/core/text/RichTextarea";

/**
 * Evidence for the New (reshaped 2026-12-01, Jen's picks). The moment comes
 * first, then every line it proved, tapped; a line not written yet is typed
 * right there. Each line gathers all its proof in one place: what was
 * written here, what a Live It step proved, what Noticed filed against the
 * old line, and Evidence Bank entries filed under it. "Read them to me" is
 * for the days the old line is loud: one line at a time, old line in grey,
 * truer line in bold, the proof beneath.
 */
export function Evidence() {
  return (
    <Suspense fallback={<Spinner />}>
      <EvidenceInner />
    </Suspense>
  );
}

type Gathered = NonNullable<ReturnType<typeof useQuery<typeof api.renewedMind.entries.gathered>>>;
type Line = Gathered["lines"][number];

function EvidenceInner() {
  const params = useSearchParams();
  const data = useQuery(api.renewedMind.entries.gathered);
  const add = useMutation(api.renewedMind.entries.addEvidenceMany);
  const remove = useMutation(api.renewedMind.entries.removeEvidence);
  const file = useMutation(api.renewedMind.entries.fileFromBank);
  const { busy, error, run } = useAction();
  const [text, setText] = useState(() => params.get("text") ?? "");
  const [picked, setPicked] = useState<Id<"rmBeliefs">[]>(() => { const b = params.get("belief"); return b ? [b as Id<"rmBeliefs">] : []; });
  const [writingNew, setWritingNew] = useState(false);
  const [newLine, setNewLine] = useState("");
  const [oldLine, setOldLine] = useState("");
  const [kept, setKept] = useState(false);
  const [reading, setReading] = useState(false);
  const [fileTo, setFileTo] = useState<Record<string, Id<"rmBeliefs"> | "">>({});
  if (!data) return <Spinner />;
  const active = data.lines.filter((l) => !l.belief.retiredAt);
  const withProof = data.lines.filter((l) => l.items.length > 0);
  const flip = (id: Id<"rmBeliefs">) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const ready = text.trim() && (picked.length > 0 || (writingNew && newLine.trim()));

  return (
    <div className="sh-container sh-narrow">
      <PageTitle title="Evidence for the New" subtitle="Moments that proved the truer line. Small counts. Read them on the days the old line is loud." />

      {reading ? (
        <Deck lines={withProof} onClose={() => setReading(false)} />
      ) : (
        <>
          <Card>
            <Field label="What happened" hint="Specific and small. &ldquo;I said no to the extra shift and nothing broke.&rdquo;">
              <RichTextarea className="sh-input sh-textarea" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={400} />
            </Field>
            <CrisisNotice texts={[text]} />
            <Field label="What does this moment say about you?" hint={active.length ? "Tap every line it proves. One moment often proves two." : "No lines yet: write the first one right here."}>
              <div className="sh-chips">
                {active.map((l) => <button key={l.belief._id} type="button" className="sh-chip" aria-pressed={picked.includes(l.belief._id)} onClick={() => flip(l.belief._id)}>{l.belief.newLine}</button>)}
                <button type="button" className="sh-chip" aria-pressed={writingNew || active.length === 0} onClick={() => setWritingNew(!writingNew)}>A line I haven&apos;t written yet…</button>
              </div>
              {(writingNew || active.length === 0) && (
                <div className="sh-stack-sm mt-2">
                  <input className="sh-input" value={newLine} maxLength={300} onChange={(e) => setNewLine(e.target.value)} placeholder="The truer line, in your words" aria-label="The truer line" />
                  <input className="sh-input" value={oldLine} maxLength={200} onChange={(e) => setOldLine(e.target.value)} placeholder="The old line it answers (optional)" aria-label="The old line it answers" />
                  <p className="sh-hint">Both go into <Link href="/renewed-mind/beliefs" className="sh-link">Put Off, Put On</Link> too, so the line comes up to rehearse. Where it came from and a verse can be added there later.</p>
                </div>
              )}
            </Field>
            <ErrorNote error={error} />
            <div className="sh-row sh-wrap" style={{ gap: "0.5rem" }}>
              <Btn disabled={busy || !ready} onClick={() => void run(async () => {
                const useNew = (writingNew || active.length === 0) && newLine.trim();
                await add({ beliefIds: picked, text, newLine: useNew ? newLine : undefined, oldLine: useNew ? oldLine || undefined : undefined });
                setText("");
                setNewLine("");
                setOldLine("");
                setWritingNew(false);
                setKept(true);
                setTimeout(() => setKept(false), 1800);
              })}>Add it</Btn>
              {withProof.length > 0 && <Btn variant="secondary" onClick={() => setReading(true)}>Read them to me</Btn>}
              {kept && <Note>Kept.</Note>}
            </div>
          </Card>

          {data.lines.map((l) => {
            if (l.items.length === 0) return null;
            return (
              <Card key={l.belief._id} tone="alt">
                <p className="rm-old">{l.belief.oldLine}</p>
                <p className="rm-new">{l.belief.newLine}</p>
                {l.belief.retiredAt && <p className="sh-hint">Retired from rehearsal; the proof stays.</p>}
                {l.items.map((it) => (
                  <div key={it.key} className="rm-entry">
                    <p>{it.text} <span className="sh-muted">· {timeAgo(it.createdAt)}</span><span className="rm-tag">{SOURCE_LABEL[it.source as EvidenceSource]}</span></p>
                    {it.id && <button type="button" className="sh-link" disabled={busy} onClick={() => { if (window.confirm("Delete this one?")) void run(() => remove({ id: it.id! })); }}>Delete</button>}
                  </div>
                ))}
              </Card>
            );
          })}

          {data.bank.length > 0 && active.length > 0 && (
            <Card>
              <h2 className="sh-h2">Also in your Evidence Bank</h2>
              <p className="sh-hint">Specific things you did, logged in Tend, not tied to a line yet. File any of them under the line it proves.</p>
              {data.bank.slice(0, 12).map((b) => (
                <div key={b.id} className="rm-entry">
                  <p>{b.text}{b.showed ? <span className="sh-muted"> → {b.showed}</span> : null} <span className="sh-muted">· {timeAgo(b.createdAt)}</span></p>
                  <div className="sh-row sh-wrap" style={{ gap: "0.4rem" }}>
                    <select className="sh-input sh-input-sm" value={fileTo[b.id] ?? ""} onChange={(e) => setFileTo({ ...fileTo, [b.id]: e.target.value as Id<"rmBeliefs"> | "" })} aria-label="File under">
                      <option value="">File under…</option>
                      {active.map((l) => <option key={l.belief._id} value={l.belief._id}>{l.belief.newLine}</option>)}
                    </select>
                    <Btn variant="secondary" disabled={busy || !fileTo[b.id]} onClick={() => void run(async () => { await file({ tendId: b.id, beliefId: fileTo[b.id] as Id<"rmBeliefs"> }); })}>File it</Btn>
                  </div>
                </div>
              ))}
            </Card>
          )}

          <Note>
            Proof gathers here from four places: what you write on this page, Live It steps you marked &ldquo;it proved it&rdquo;, Noticed entries filed against an old line, and anything you file from Tend&apos;s <Link href="/tend/tools/evidenceBank" className="sh-link">Evidence Bank</Link>. The coach, Mom, and Dad can hand one back on a hard day, rarely, the way they use your mantel.
          </Note>
        </>
      )}
    </div>
  );
}

/** For the days the old line is loud: one line at a time, the proof beneath. */
function Deck({ lines, onClose }: { lines: Line[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const l = lines[Math.min(i, lines.length - 1)];
  if (!l) return <Card><p className="sh-muted">Nothing to read yet.</p><Btn variant="ghost" onClick={onClose}>Back</Btn></Card>;
  return (
    <Card className="rm-deck">
      <p className="sh-hint">The old line said</p>
      <p className="rm-old">{l.belief.oldLine}</p>
      <p className="sh-hint">What&apos;s truer, in your words</p>
      <p className="rm-new">{l.belief.newLine}</p>
      {l.belief.verseText && <p className="sh-muted">{l.belief.verseText}{l.belief.verse ? ` (${l.belief.verse})` : ""}</p>}
      <p className="sh-hint">What actually happened, {l.items.length === 1 ? "one time" : `${l.items.length} times`}</p>
      {l.items.map((it) => <p key={it.key} className="rm-entry">{it.text}<span className="rm-tag">{SOURCE_LABEL[it.source as EvidenceSource]}</span></p>)}
      <div className="rm-deck-nav">
        <Btn variant="ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Previous line</Btn>
        <span className="sh-hint">{Math.min(i, lines.length - 1) + 1} of {lines.length}</span>
        {i < lines.length - 1 ? <Btn onClick={() => setI(i + 1)}>Next line</Btn> : <Btn onClick={onClose}>That&apos;s all of them</Btn>}
      </div>
      <p className="sh-hint mt-3"><button type="button" className="sh-link" onClick={onClose}>Back to adding</button></p>
    </Card>
  );
}
