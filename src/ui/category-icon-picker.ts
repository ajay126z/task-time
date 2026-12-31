import { FuzzySuggestModal, getIconIds, setIcon, type App, type FuzzyMatch } from "obsidian";

import { categoryIcons } from "./category-icons";

export function iconLabel(id?: string) {
  if (id && categoryIcons.includes(id)) return id.replace(/^tasktime-(.)/, (_, first: string) => first.toUpperCase());
  return id ? id.replace(/^lucide-/, "").replace(/[-_]+/g, " ") : "No icon";
}

export function chooseCategoryIcon(app: App, selected: string | undefined, color: string, choose: (value?: string) => void) {
  const common = ["briefcase", "users", "heart", "coffee", "house", "dumbbell", "book-open", "calendar", "star", "music", "plane"];
  const ids = getIconIds();
  const byName = new Map(ids.map(id => [id.replace(/^lucide-/, ""), id]));
  const favorites = common.map(name => byName.get(name)).filter((id): id is string => !!id);
  const items = [...new Set(["", ...(selected ? [byName.get(selected) ?? selected] : []), ...categoryIcons, ...favorites, ...ids])];
  class IconPicker extends FuzzySuggestModal<string> {
    getItems() { return items; }
    getItemText(id: string) { return iconLabel(id); }
    renderSuggestion(match: FuzzyMatch<string>, el: HTMLElement) {
      el.addClass("tasktime-icon-option");
      setIcon(el.createSpan({ attr: { "aria-hidden": "true" } }), match.item || "circle-slash");
      super.renderSuggestion(match, el.createSpan());
      el.title = iconLabel(match.item);
      if (match.item.replace(/^lucide-/, "") === (selected ?? "").replace(/^lucide-/, "")) {
        el.addClass("is-current-icon");
        setIcon(el.createSpan({ attr: { "aria-label": "Current icon" } }), "check");
      }
    }
    onChooseItem(id: string) { choose(id || undefined); }
  }
  const modal = new IconPicker(app);
  modal.resultContainerEl.addClass("tasktime-icon-grid");
  modal.resultContainerEl.style.setProperty("--tt-tint", color);
  modal.setPlaceholder("Search category icons");
  modal.open();
}
