import { moment as obsidianMoment } from "obsidian";
import type Moment from "moment";

/** Use Obsidian's singleton with a callable type under both TS module modes. */
export function moment(input: Date): Moment.Moment {
  const factory = obsidianMoment as unknown as typeof Moment;
  return factory(input);
}
