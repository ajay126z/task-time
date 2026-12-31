// Opening setup never starts a recording. Keep these labels shared across entry points.
export const timerLabels = {
  feature: "Activity timer",
  setup: "Timer setup",
  start: "Start timer",
  categoryStart: "Choose a category to start the timer.",
  maximum: "Maximum duration (min)",
  stopNext: "Stop at next scheduled activity",
  review: "Review recording",
} as const;
