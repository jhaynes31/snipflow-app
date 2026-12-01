"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CrisisNotice } from "@/core/safety/CrisisNotice";
import { Btn, Card, ErrorNote, Field, Note, PageTitle, Spinner, timeAgo, useAction } from "@/core/ui";
import { RichTextarea } from "@/core/text/RichTextarea";

/**
 * Evidence for the New. Each truer line collects the moments that proved
 * it: "I said no and nothing broke." Pairing the old belief with a real
 * experience that contradicts it is how the rewrite holds.
 */
export function Evidence() {
  return (
    <Suspense fallback={<Spinner />}>
      <EvidenceInner />
    </Suspense>
  );
}

function EvidenceInner() {
  const params = useSearchParams();
  const beliefs = useQuery(api.renewedMind.entries.beliefs);
  const rows = useQuery(api.renewedMind.entries.evidence);
  const add = useMutation(api.renewedMind.entries.addEvidence);
  const addForNew = useMutation(api.renewedMind.entries.addEvidenceForNewLine);
  const remove = useMutation(api.renewedMind.entries.removeEvidence);
  const { busy, error, run } = useAction();
  const NEW = "__new";
  const [beliefId, setBeliefId] = useState<Id<"rmBeliefs"> | "" | typeof NEW>(() => (params.get("belief") as Id<"rmBeliefs"> | null) ?? "");
  const [newLine, setNewLine] = useState("");
  const [oldLine, setOldLine] = useState("");
  const [text, setText] = useState(() => params.get("text") ?? "");
  const [kept, setKept] = useState(false);
  if (!beliefs || !rows) return <Spinner />;
  const active = beliefs.filter((b) => !b.retiredAt);
  const byBelief = (id: Id<"rmBeliefs">) => rows.filter((r) => r.beliefId === id);
  const writingNew = beliefId === NEW || active.length === 0;
  const ready = text.trim() && (writingNew ? newLine.trim() : beliefId);

  return (
    <div className="sh-container sh-narrow">
      <PageTitle title="Evidence for the New" subtitle="Moments that proved the truer line. Small counts. Read them on the days the old line is loud." />
      <Card>
        <Field label="Which line did this prove?" hint={active.length === 0 ? "No lines yet: write the first one right here." : "Pick one, or type a line you haven't written down yet."}>
          {active.length > 0 && (
            <select className="sh-input" value={beliefId} onChange={(e) => setBeliefId(e.target.value as Id<"rmBeliefs"> | "" | typeof NEW)}>
              <option value="">Pick one</option>
              {active.map((b) => <option key={b._id} value={b._id}>{b.newLine}</option>)}
              <option value={NEW}>A line I haven&apos;t written yet…</option>
            </select>
          )}
          {writingNew && (
            <div className="sh-stack-sm mt-2">
              <input className="sh-input" value={newLine} maxLength={300} onChange={(e) => setNewLine(e.target.value)} placeholder="The truer line, in your words" aria-label="The truer line" />
              <input className="sh-input" value={oldLine} maxLength={200} onChange={(e) => setOldLine(e.target.value)} placeholder="The old line it answers (optional)" aria-label="The old line it answers" />
              <p className="sh-hint">Both go into <Link href="/renewed-mind/beliefs" className="sh-link">Put Off, Put On</Link> too, so the line comes up to rehearse. You can add where it came from and a verse there later.</p>
            </div>
          )}
        </Field>
        <Field label="What happened" hint="Specific and small. &ldquo;I said no to the extra shift and nothing broke.&rdquo;">
          <RichTextarea className="sh-input sh-textarea" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={400} />
        </Field>
        <CrisisNotice texts={[text]} />
        <ErrorNote error={error} />
        <div className="sh-row sh-wrap" style={{ gap: "0.5rem" }}>
          <Btn disabled={busy || !ready} onClick={() => void run(async () => {
            if (writingNew) {
              const id = await addForNew({ newLine, oldLine: oldLine || undefined, text });
              setBeliefId(id);
              setNewLine("");
              setOldLine("");
            } else {
              await add({ beliefId: beliefId as Id<"rmBeliefs">, text });
            }
            setText("");
            setKept(true);
            setTimeout(() => setKept(false), 1800);
          })}>Add it</Btn>
          {kept && <Note>Kept.</Note>}
        </div>
      </Card>
      {beliefs.map((b) => {
        const list = byBelief(b._id);
        if (list.length === 0) return null;
        return (
          <Card key={b._id} tone="alt">
            <p className="rm-new">{b.newLine}</p>
            {list.map((r) => (
              <div key={r._id} className="rm-entry">
                <p>{r.text} <span className="sh-muted">· {timeAgo(r.createdAt)}</span></p>
                <Btn variant="ghost" disabled={busy} onClick={() => void run(() => remove({ id: r._id }))}>Delete</Btn>
              </div>
            ))}
          </Card>
        );
      })}
      <Note>
        Tend&apos;s <Link href="/tend/tools/evidenceBank" className="sh-link">Evidence Bank</Link> is the wider record of what you did and what it showed. This one is narrower: proof for a specific line you&apos;re rewriting.
      </Note>
    </div>
  );
}
