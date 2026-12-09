/** Put the current time about one-third across, leaving more room for upcoming work. */
export function timelineScrollFor(minute: number, viewportWidth: number, trackWidth = 1440): number {
  return Math.max(0, Math.min(trackWidth - viewportWidth, minute - viewportWidth / 3));
}
