import { useState } from "react";
import Prompter from "~/components/prompter/Prompter";
import type { ScriptParts } from "~/lib/prompterBeats";

export interface QueueEntry {
  id: number;
  title: string;
  parts: ScriptParts;
  scriptId?: number;
}

/**
 * The teleprompter, one script after another. Between two scripts John sees
 * what is next and chooses to go on or stop, so a shirt change or a sip of
 * water never fights the countdown.
 */
export default function PrompterQueue({ entries, onClose, onDone }: { entries: QueueEntry[]; onClose: () => void; onDone?: (entry: QueueEntry) => void }) {
  const [index, setIndex] = useState(0);
  const [between, setBetween] = useState(false);
  const entry = entries[index];
  if (!entry) return null;

  const finish = () => {
    onDone?.(entry);
    if (index + 1 < entries.length) setBetween(true);
    else onClose();
  };

  if (between) {
    const next = entries[index + 1];
    return (
      <div className="fixed inset-0 z-[70] bg-[#0B0B0D] text-[#F5F5F0] flex items-center justify-center p-6" data-queue-between>
        <div className="max-w-md w-full text-center space-y-5">
          <p className="text-[#6E6E76] text-sm uppercase tracking-widest font-body">
            {index + 1} of {entries.length} done
          </p>
          <h2 className="font-display text-2xl text-[#E0B45C]">Next up</h2>
          <p className="font-body text-lg">{next.title}</p>
          <div className="flex justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setIndex(index + 1);
                setBetween(false);
              }}
              className="px-6 py-3 rounded-lg bg-[#E0B45C] text-[#0B0B0D] font-bold font-display"
              data-queue-next
            >
              Start the next one
            </button>
            <button type="button" onClick={onClose} className="px-6 py-3 rounded-lg border border-[#6E6E76] text-[#F5F5F0] font-display">
              Stop for now
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <Prompter key={entry.id} parts={entry.parts} scriptId={entry.scriptId} title={`${index + 1} of ${entries.length}: ${entry.title}`} onClose={finish} />;
}
