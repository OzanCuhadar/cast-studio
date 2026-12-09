/** A random internal id. Never shown to the user. */
export function newId(): string {
  return crypto.randomUUID();
}

/**
 * The next human-readable code for a list, e.g. "H-3" when "H-1" and "H-2" exist.
 * Numbers are never reused, so codes stay stable when an item in the middle is deleted.
 */
export function nextCode(prefix: string, existing: readonly { code: string }[]): string {
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  let max = 0;
  for (const { code } of existing) {
    const match = pattern.exec(code);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${max + 1}`;
}
