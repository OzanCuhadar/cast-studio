/**
 * The paper behind a control structure: a fine grid with a stronger line every fifth square,
 * faint enough to stay in the background (colours in index.css, for both themes).
 * Render it inside <ReactFlow>.
 */
import { Background, BackgroundVariant } from '@xyflow/react';

export function DiagramGrid() {
  return (
    <>
      <Background
        id="minor"
        variant={BackgroundVariant.Lines}
        gap={24}
        lineWidth={1}
        color="var(--color-grid-minor)"
      />
      <Background
        id="major"
        variant={BackgroundVariant.Lines}
        gap={120}
        lineWidth={1}
        color="var(--color-grid-major)"
      />
    </>
  );
}
