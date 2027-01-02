import { Menu, setIcon, setTooltip } from "obsidian";

export function plannerTooltip(element: HTMLElement, text: string) {
  if (!element.closest?.(".tasktime-no-tooltips")) setTooltip(element, text);
}

export function iconButton(nav: HTMLElement, icon: string, label: string, onClick: () => void, tooltip = true) {
  const b = nav.createEl("button", { cls: "clickable-icon tasktime-icon-button", attr: { type: "button", "aria-label": label } });
  setIcon(b, icon);
  b.onclick = onClick;
  if (tooltip) plannerTooltip(b, label);
  return b;
}

/** A native selection can deliver its callback again during dismissal. */
export function oncePerOpening(action: () => void) {
  let handled = false;
  return () => {
    if (handled) return;
    handled = true;
    action();
  };
}

// Toolbar buttons are replaced during refresh. Keep the session on the pane.
interface MenuSession {
  button: string;
  close(): void;
}
const active = new WeakMap<HTMLElement, MenuSession>();
const dismissed = new WeakMap<HTMLElement, number>();

function bindMenuTap(trigger: HTMLElement, begin: () => void, toggle: () => void) {
  let press: { id: number; x: number; y: number; touch: boolean } | undefined;
  let handled = false;
  const cancel = () => { press = undefined; };
  const moved = (point: { clientX: number; clientY: number }) =>
    !press || Math.hypot(point.clientX - press.x, point.clientY - press.y) > 12;
  const finish = (event: Event) => {
    cancel();
    if (event.cancelable) event.preventDefault();
    toggle();
  };
  trigger.addEventListener("pointerdown", event => {
    begin();
    handled = event.pointerType === "touch";
    cancel();
    if (!handled || !event.isPrimary) return;
    if (event.cancelable) event.preventDefault();
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, touch: false };
  });
  trigger.addEventListener("pointermove", event => {
    if (press && !press.touch && moved(event)) cancel();
  });
  trigger.addEventListener("pointercancel", cancel);
  trigger.addEventListener("pointerup", event => {
    if (!press || press.touch || event.pointerId !== press.id) return;
    if (moved(event)) cancel();
    else finish(event);
  });

  // WebKit can use the first compatibility click to focus a button in a sheet.
  // When touch events are available, wait for touchend before presenting the menu.
  trigger.addEventListener("touchstart", event => {
    if (!press) begin();
    handled = true;
    if (event.touches.length !== 1) return cancel();
    const finger = event.touches[0];
    press = { id: finger.identifier, x: finger.clientX, y: finger.clientY, touch: true };
  }, { passive: true });
  trigger.addEventListener("touchmove", event => {
    if (event.touches.length !== 1 || moved(event.touches[0])) cancel();
  }, { passive: true });
  trigger.addEventListener("touchcancel", cancel);
  trigger.addEventListener("touchend", event => {
    const finger = event.changedTouches[0];
    if (!press?.touch || event.touches.length || !finger || press.id !== finger.identifier || moved(finger)) return cancel();
    finish(event);
  }, { passive: false });

  return () => handled;
}

function menuButton(trigger: HTMLElement) {
  if (trigger.getAttribute("data-tt-nav") === "reset") return "zoom";
  if (trigger.classList.contains("tasktime-cycle-period")) return "cycle-period";
  return trigger.classList.contains("tasktime-visibility-menu") ? "options" : "layout";
}

export function mobileMenuTrigger(trigger: HTMLElement, pane: HTMLElement, populate: (menu: Menu) => void) {
  let pressed: MenuSession | undefined;
  const begin = () => {
    // Obsidian can dismiss the menu between finger down and finger up.
    pressed = active.get(pane);
    dismissed.delete(pane);
  };
  const toggle = () => {
    const current = active.get(pane);
    const previous = current ?? pressed;
    pressed = undefined;
    current?.close();
    if (previous?.button === menuButton(trigger)) return;
    showPlannerMenu(trigger, populate, pane);
  };
  // Native header actions have their own activation path outside the planner.
  const tapped = pane.contains(trigger) ? bindMenuTap(trigger, begin, toggle) : undefined;
  if (!tapped) trigger.addEventListener("pointerdown", begin);
  return (event: MouseEvent) => {
    if (event?.detail > 0) {
      if (tapped?.()) return;
      // Ignore a trailing click on a freshly rendered button during dismissal.
      const lastHide = dismissed.get(pane);
      if (!pressed && (active.has(pane) || (lastHide !== undefined && Date.now() - lastHide < 350))) return;
    }
    toggle();
  };
}

/** Let Obsidian choose native or in-app presentation in the trigger's window. */
export function showPlannerMenu(trigger: HTMLElement, populate: (menu: Menu) => void, pane?: HTMLElement) {
  if (trigger.getAttribute("aria-expanded") === "true") return;
  const menu = new Menu();
  populate(menu);
  const bounds = trigger.getBoundingClientRect();
  trigger.setAttribute("aria-expanded", "true");
  const release = oncePerOpening(() => {
    trigger.setAttribute("aria-expanded", "false");
    if (pane) {
      active.delete(pane);
      dismissed.set(pane, Date.now());
    }
  });
  if (pane) active.set(pane, {
    button: menuButton(trigger),
    close() {
      // Release immediately even when the native hide callback arrives later.
      release();
      menu.hide();
    },
  });
  menu.onHide(release);
  try {
    menu.showAtPosition({ x: bounds.left, y: bounds.bottom }, trigger.ownerDocument);
  } catch (error) {
    release();
    throw error;
  }
}
