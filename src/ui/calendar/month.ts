import { addDays, dateKey, parseKey } from "../../domain/plan";
import { weekStart } from "../../domain/weekly";

export function monthDays(date: string, firstWeekday: number): string[] {
  const first = `${date.slice(0, 7)}-01`;
  const start = weekStart(first, firstWeekday);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
export function shiftMonth(date: string, offset: number): string {
  const value = parseKey(date), day = value.getDate();
  value.setDate(1); value.setMonth(value.getMonth() + offset);
  const last = new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate();
  value.setDate(Math.min(day, last));
  return dateKey(value);
}
