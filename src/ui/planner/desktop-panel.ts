import type { TaskTimeData } from "../../core/types";
import { mobileUI } from "../mobile";
import type { PlannerContext } from "./context";

export function panelSide(root: HTMLElement, position: TaskTimeData["desktopTaskPanel"]) {
  if (mobileUI(root.ownerDocument) || position === "bottom") return;
  if (root.clientWidth < (position === "auto" ? 900 : 700)) return;
  return position === "left" ? "left" : "right";
}

type PanelContext = Pick<PlannerContext, "mode" | "plugin" | "render" | "contentEl" | "busy" | "dirty">;

export function resizeSidePanel(context: PanelContext, split: HTMLElement, divider: HTMLElement, side: "left" | "right") {
  const app = context.plugin.app;
  const key = "tasktime:panel-width:" + context.mode;
  const sign = side === "left" ? 1 : -1;
  const min = 240;
  const max = Math.max(min, Math.min(560, Math.floor(split.clientWidth * 0.46)));
  let width = 320;
  split.addClass("tasktime-side-panel");
  split.setAttribute("data-side", side);
  divider.setAttribute("aria-orientation", "vertical");
  divider.setAttribute("aria-valuemin", String(min));
  divider.setAttribute("aria-valuemax", String(max));
  function apply(value: number) {
    width = Math.min(max, Math.max(min, Math.round(value)));
    split.style.setProperty("--tt-panel-width", width + "px");
    divider.setAttribute("aria-valuenow", String(width));
    divider.setAttribute("aria-valuetext", width + " pixels");
  }
  const saved: unknown = app?.loadLocalStorage?.(key)
    ?? (context.mode === "cycle" ? app?.loadLocalStorage?.("tasktime:panel-width:month") : undefined);
  apply(typeof saved === "number" && Number.isFinite(saved) ? saved : width);

  function commit(focus: boolean) {
    app?.saveLocalStorage?.(key, width);
    context.render();
    if (focus) context.contentEl.querySelector<HTMLElement>(".tasktime-divider")?.focus({ preventScroll: true });
  }
  divider.ondblclick = () => { apply(320); commit(true); };
  divider.onkeydown = event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    apply(event.key === "Home" ? min : event.key === "End" ? max :
      width + sign * (event.key === "ArrowLeft" ? -16 : 16));
    commit(true);
  };
  divider.onpointerdown = event => {
    if (event.button !== 0 || context.busy) return;
    event.preventDefault();
    divider.setPointerCapture(event.pointerId);
    const initial = width;
    context.busy = true;
    divider.onpointermove = move => {
      if (move.pointerId === event.pointerId) apply(initial + sign * (move.clientX - event.clientX));
    };
    const finish = (end: PointerEvent) => {
      if (end.pointerId !== event.pointerId) return;
      divider.onpointermove = divider.onpointerup = divider.onpointercancel = divider.onlostpointercapture = null;
      context.busy = false;
      if (end.type !== "pointerup") apply(initial);
      if (width !== initial) commit(false);
      else if (context.dirty) context.render();
    };
    divider.onpointerup = divider.onpointercancel = divider.onlostpointercapture = finish;
  };
}
