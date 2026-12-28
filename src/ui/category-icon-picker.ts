import { FuzzySuggestModal, getIconIds, setIcon, type App, type FuzzyMatch } from "obsidian";

export function iconLabel(id?: string) {
  return id ? id.replace(/^lucide-/, "").replace(/[-_]+/g, " ") : "No icon";
}

export function chooseCategoryIcon(app: App, selected: string | undefined, choose: (value?: string) => void) {
  const common = ["briefcase", "users", "heart", "coffee", "house", "dumbbell", "book-open", "calendar", "star", "music", "plane"];
  const ids = getIconIds();
  const byName = new Map(ids.map(id => [id.replace(/^lucide-/, ""), id]));
  const favorites = common.map(name => byName.get(name)).filter((id): id is string => !!id);
  const items = [...new Set(["", ...favorites, ...ids])];
  class IconPicker extends FuzzySuggestModal<string> {
    getItems() { return items; }
    getItemText(id: string) { return iconLabel(id); }
    renderSuggestion(match: FuzzyMatch<string>, el: HTMLElement) {
      el.addClass("tasktime-icon-option");
      setIcon(el.createSpan({ attr: { "aria-hidden": "true" } }), match.item || "circle-slash");
      super.renderSuggestion(match, el.createSpan());
      if (match.item === (selected ?? "")) setIcon(el.createSpan({ attr: { "aria-label": "Current icon" } }), "check");
    }
    onChooseItem(id: string) { choose(id || undefined); }
  }
  const modal = new IconPicker(app);
  modal.setPlaceholder("Search category icons");
  modal.open();
}
