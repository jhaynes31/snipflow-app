import { useState } from "react";
import type { TopicSelection } from "~/server/topics";
import type { ScriptResult } from "~/server/scriptGenerator";
import ScriptGenerator from "~/components/ScriptGenerator";
import BrollFinder from "~/components/BrollFinder";

/**
 * The B roll tab: the script tool, then real footage for that script.
 * Topic, pain point, and tone come from the hub like every tab.
 */
export default function BrollTab({
  selection,
  tone,
}: {
  selection: TopicSelection | null;
  tone: string;
}) {
  const [script, setScript] = useState<ScriptResult | null>(null);
  return (
    <div className="space-y-6">
      <ScriptGenerator selection={selection} tone={tone} onResult={setScript} showPlanner={false} />
      <BrollFinder script={script} />
    </div>
  );
}
