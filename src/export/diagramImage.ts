/** Saves the control structure diagram as a PNG picture, framed around all boxes. */
import { getNodesBounds, getViewportForBounds } from '@xyflow/react';
import type { Node } from '@xyflow/react';
import { toPng } from 'html-to-image';

/** The boxes as drawn, read from the page, for diagrams whose nodes we don't hold. */
function nodesFromPage(container: HTMLElement): Node[] {
  return [...container.querySelectorAll<HTMLElement>('.react-flow__node')].map((el, i) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return {
      id: el.dataset.id ?? String(i),
      position: { x: m.m41, y: m.m42 },
      data: {},
      measured: { width: el.offsetWidth, height: el.offsetHeight },
    };
  });
}

/**
 * The diagram as a PNG data URL with its size.
 * @param container the element that holds the React Flow diagram
 * @param nodes the diagram's boxes (with measured sizes); read from the page when left out
 */
export async function diagramPicture(
  container: HTMLElement,
  nodes: Node[] = nodesFromPage(container),
): Promise<{ dataUrl: string; width: number; height: number }> {
  const viewport = container.querySelector<HTMLElement>('.react-flow__viewport');
  if (!viewport || nodes.length === 0) throw new Error('There is no diagram to save yet.');

  const bounds = getNodesBounds(nodes);
  const width = Math.max(800, Math.ceil(bounds.width + 200));
  const height = Math.max(500, Math.ceil(bounds.height + 200));
  const view = getViewportForBounds(bounds, width, height, 0.5, 2, 0.1);

  // Pictures go into reports and slides: always in the light colours, also in the dark theme.
  const wasLight = container.classList.contains('light');
  container.classList.add('no-motion');
  container.classList.add('light');
  try {
    const dataUrl = await toPng(viewport, {
      backgroundColor: '#ffffff',
      width,
      height,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
      },
    });
    return { dataUrl, width, height };
  } finally {
    if (!wasLight) container.classList.remove('light');
    container.classList.remove('no-motion');
  }
}

export async function downloadDiagramPng(
  container: HTMLElement,
  nodes: Node[],
  fileName: string,
): Promise<void> {
  const { dataUrl } = await diagramPicture(container, nodes);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  link.click();
}
