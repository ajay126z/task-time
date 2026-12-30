import { mobileUI } from "../mobile";
import type { PlannerContext } from "./context";
type PaneContext = Pick<PlannerContext, "mode" | "plugin" | "monthRatio" | "weekRatio" | "clockRatio" | "render" | "contentEl" | "busy">;

/** Pointer and keyboard resizing share the same view-owned ratios. */
export function resizePlannerPanes(context: PaneContext, split: HTMLElement, upper: HTMLElement, divider: HTMLElement, lower: HTMLElement, weekly: boolean) {
  const monthly = context.mode === "month" || context.mode === "cycle";
  const ratio = () => monthly ? context.monthRatio : weekly ? context.weekRatio : context.clockRatio;
  const setRatio = (value: number) => { if (monthly) context.monthRatio = value; else if (weekly) context.weekRatio = value; else context.clockRatio = value; };
  const storage = context.mode === "cycle" ? context.plugin.app : undefined;
  const mobileCycle = context.mode === "cycle" && mobileUI(context.contentEl.ownerDocument);
  const key = mobileCycle ? "tasktime:panel-height:cycle-mobile" : "tasktime:panel-height:cycle";
  const defaultRatio = context.mode === "month" && context.plugin.data.monthLayout === "compact" ? 50 : monthly && !mobileCycle ? 70 : 60;
  const saved: unknown = storage?.loadLocalStorage?.(key);
  if (typeof saved === "number" && saved >= 20 && saved <= 80) setRatio(saved);
  const commit = () => {
    storage?.saveLocalStorage?.(key, ratio());
    context.render();
  };
  const applySize = () => {
    upper.style.flex = `${ratio()} 1 0px`;
    lower.style.flex = `${100 - ratio()} 1 0px`;
    divider.setAttribute("aria-valuenow", String(Math.round(ratio())));
  };
  applySize();
  divider.ondblclick = () => { setRatio(defaultRatio); commit(); };
  divider.onkeydown = (event) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    setRatio(event.key === "Home" ? 20 : event.key === "End" ? 80 : Math.max(20, Math.min(80, ratio() + (event.key === "ArrowUp" ? -5 : 5))));
    commit();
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
      commit();
    };
    divider.onpointerup = finish; divider.onpointercancel = finish; divider.onlostpointercapture = finish;
  };

}
