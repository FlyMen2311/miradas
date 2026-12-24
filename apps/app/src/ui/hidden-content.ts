/** How much shows of the fade at each edge, from 0 to 1, for a list `offset` down, in a gap `height` tall. */
export function hiddenContent(
  { offset, height, content }: { offset: number; height: number; content: number },
  fade: number,
): { above: number; below: number } {
  const share = (hidden: number) => Math.min(1, Math.max(0, hidden / fade));
  // Until both are measured nothing is known to be hidden.
  if (height === 0 || content === 0) return { above: 0, below: 0 };
  return { above: share(offset), below: share(content - height - offset) };
}
