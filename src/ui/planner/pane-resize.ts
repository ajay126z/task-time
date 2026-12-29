import type { PlannerContext } from "./context";
type PaneContext = Pick<PlannerContext, "mode" | "monthRatio" | "weekRatio" | "clockRatio" | "render" | "contentEl" | "busy">;

/** Pointer and keyboard resizing share the same view-owned ratios. */
export function resizePlannerPanes(context: PaneContext, split: HTMLElement, upper: HTMLElement, divider: HTMLElement, lower: HTMLElement, weekly: boolean) {
  const monthly = context.mode === "month" || context.mode === "cycle";
  const ratio = () => monthly ? context.monthRatio : weekly ? context.weekRatio : context.clockRatio;
  const setRatio = (value: number) => { if (monthly) context.monthRatio = value; else if (weekly) context.weekRatio = value; else context.clockRatio = value; };
  const applySize = () => {
    upper.style.flex = `${ratio()} 1 0px`;
    lower.style.flex = `${100 - ratio()} 1 0px`;
    divider.setAttribute("aria-valuenow", String(Math.round(ratio())));
  };
  applySize();
  divider.ondblclick = () => { setRatio(monthly ? 70 : 60); context.render(); };
  divider.onkeydown = (event) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    setRatio(event.key === "Home" ? 20 : event.key === "End" ? 80 : Math.max(20, Math.min(80, ratio() + (event.key === "ArrowUp" ? -5 : 5))));
    context.render();
    context.contentEl.querySelector<HTMLElement>(".tasktime-divider")?.focus();
  };
  divider.onpointerdown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault(); divider.setPointerCapture(event.pointerId); context.busy = true;
    divider.onpointermove = (move) => {
      const rect = split.getBoundingClientRect();
      setRatio(Math.max(20, Math.min(80, (move.clientY - rect.top) / rect.height * 100)));
      applySize();
    };
    const finish = () => {
      divider.onpointermove = null; divider.onpointerup = null; divider.onpointercancel = null; divider.onlostpointercapture = null;
      context.busy = false;
      context.render();
    };
    divider.onpointerup = finish; divider.onpointercancel = finish; divider.onlostpointercapture = finish;
  };

}
