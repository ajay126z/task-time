import { dateKey, MIN_ACTIVITY, parseKey } from "./plan";

export function validActivityInput(date: string, start: number, duration: number): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && dateKey(parseKey(date)) === date
    && Number.isInteger(start) && Number.isInteger(duration)
    && start >= 0 && start < 1440 && duration >= MIN_ACTIVITY && start + duration <= 1440;
}
