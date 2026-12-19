import { validActivityInput } from "../domain/activity-input";

export interface OccurrenceRef { id: string; date: string }
export const ruleId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
export const isRepeatDate = (date: string) => validActivityInput(date, 0, 10);
export const occurrenceKey = (link: OccurrenceRef) => `${link.id}@${link.date}`;
