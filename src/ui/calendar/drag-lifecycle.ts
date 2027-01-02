/** Active timed gestures retain document listeners until released or the owning view closes. */
const gestures = new Set<{ host: Element; cancel(): void }>();
export function trackTaskDrag(host: Element, cancel: () => void): () => void {
  const gesture = { host, cancel };
  gestures.add(gesture);
  return () => gestures.delete(gesture);
}
export function taskDragActive(doc: Document) {
  return [...gestures].some(gesture => gesture.host.ownerDocument === doc);
}
export function cancelTaskDrags(root: HTMLElement): void {
  for (const gesture of [...gestures]) {
    if (root.contains(gesture.host)) {
      gestures.delete(gesture);
      gesture.cancel();
    }
  }
}
