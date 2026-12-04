import type { ReactNode } from "react";
import { EXPORT_SIZE } from "~/lib/exportPng";

/**
 * An offscreen stage where slides and cards are laid out at their real
 * export size (1080 by 1080) so a PNG capture is one to one and crisp. It
 * sits far off the left edge of the page, still rendered by the browser,
 * never visible, never in the way of scrolling or taps.
 *
 * Children are the same card components the screen shows, rendered a
 * second time at full size; the caller keeps refs to them for export.
 */
export default function ExportStage({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" data-export-stage style={{ position: "fixed", top: 0, left: -EXPORT_SIZE * 4, width: EXPORT_SIZE, pointerEvents: "none", zIndex: -1 }}>
      <div style={{ width: EXPORT_SIZE, display: "flex", flexDirection: "column", gap: 40 }}>{children}</div>
    </div>
  );
}
