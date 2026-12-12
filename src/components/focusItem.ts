/** Puts the cursor in the first text field of a list row (data-item = id) once it is rendered. */
export function focusItemSoon(id: string): void {
  if (typeof document === 'undefined') return;
  let tries = 0;
  const find = () => {
    const row = document.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`);
    const field = row?.querySelector<HTMLElement>(
      'textarea, input[type="text"], input:not([type])',
    );
    if (field) field.focus({ preventScroll: false });
    else if (tries++ < 20) requestAnimationFrame(find);
  };
  requestAnimationFrame(find);
}
