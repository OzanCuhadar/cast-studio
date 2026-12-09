/**
 * Moves a React Flow diagram so the focused boxes and arrows sit in the middle of the view,
 * keeping the current zoom. Render it inside <ReactFlow>.
 *
 * It moves once per new focus (`focusKey`), not every time the focused set changes, so
 * clicking boxes while a flaw is focused does not make the view jump around.
 */
import { useEffect, useRef } from 'react';
import { useNodesInitialized, useReactFlow } from '@xyflow/react';

export function FocusCamera({ focusKey, ids }: { focusKey: string | null; ids: string[] }) {
  const flow = useReactFlow();
  // On a page that just opened, wait until the boxes are measured before moving.
  const ready = useNodesInitialized();
  const centeredFor = useRef<string | null>(null);
  const idList = ids.join(',');

  useEffect(() => {
    if (!focusKey) {
      centeredFor.current = null;
      return;
    }
    if (centeredFor.current === focusKey || !ready) return;

    // Arrows count through the two boxes they connect.
    const nodeIds = new Set<string>();
    for (const id of idList.split(',').filter(Boolean)) {
      if (flow.getInternalNode(id)) nodeIds.add(id);
      else {
        const edge = flow.getEdge(id);
        if (edge) {
          nodeIds.add(edge.source);
          nodeIds.add(edge.target);
        }
      }
    }
    if (nodeIds.size === 0) return;

    centeredFor.current = focusKey;
    const box = flow.getNodesBounds([...nodeIds]);
    void flow.setCenter(box.x + box.width / 2, box.y + box.height / 2, {
      zoom: flow.getZoom(),
      duration: 450,
    });
  }, [focusKey, idList, flow, ready]);

  return null;
}
