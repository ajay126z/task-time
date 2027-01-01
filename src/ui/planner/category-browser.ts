import { setIcon } from "obsidian";
import type { ActivityColor, TaskTimeData } from "../../core/types";
import { categoryLabel, categoryTree, quickCategories } from "../../domain/activity-colors";
import { addCategoryIcon } from "../category-icon";

export function choiceKeys(search: HTMLInputElement, list: HTMLElement) {
  const visible = () => Array.from(list.querySelectorAll<HTMLButtonElement>("button[title]"));
  search.onkeydown = e => {
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      visible()[0]?.focus();
    } else if (e.key === "Enter" && search.value.trim()) {
      e.preventDefault();
      const results = visible();
      if (!e.repeat && results.length === 1) results[0].click();
      else results[0]?.focus();
    }
  };
  list.onkeydown = e => {
    if (list.classList.contains("is-ordering") || e.altKey || e.metaKey || e.ctrlKey) return;
    const buttons = visible();
    const index = buttons.findIndex(button => button === e.target);
    if (index < 0) return;
    const inTree = list.classList.contains("is-browsing");
    if (inTree && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const toggle = buttons[index].previousElementSibling;
      if (toggle?.instanceOf(HTMLElement) && toggle.getAttribute("aria-expanded") === String(e.key === "ArrowLeft")) {
        toggle.click();
        visible()[index]?.focus();
      }
      return;
    }
    const columns = inTree ? 1 : list.ownerDocument.defaultView!.getComputedStyle(list).gridTemplateColumns.split(" ").length;
    const targets = new Map([["ArrowUp", index - columns], ["ArrowDown", index + columns],
      ["ArrowLeft", index - 1], ["ArrowRight", index + 1], ["Home", 0], ["End", buttons.length - 1]]);
    const target = targets.get(e.key);
    if (target === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    if (target < 0 && e.key === "ArrowUp") search.focus();
    else buttons[target]?.focus();
  };
  return visible;
}

/** Shared picker. The caller decides whether a choice saves a slot or sets a brush. */
export function categoryBrowser(root: HTMLElement, rules: ActivityColor[], data: TaskTimeData,
  select: (rule: ActivityColor) => void, startInTree = false) {
  const toolbar = root.createDiv({ cls: "tasktime-quick-toolbar" });
  const tree = categoryTree(rules);
  const parents = new Map(tree.map(({ rule, ancestors }) => [rule, ancestors.map(categoryLabel).join(" / ")] as const));
  const searchIndex = new Map(tree.map(({ rule }) => [rule, (categoryLabel(rule) + " " + parents.get(rule) + " " + rule.tag).toLowerCase()]));
  const matches = (rule: ActivityColor, query: string) => query.toLowerCase().split(/[\s/›]+/).every(part => searchIndex.get(rule)?.includes(part));
  const search = toolbar.createEl("input", { type: "search", placeholder: "Search all categories",
    attr: { "aria-label": "Search all categories" } });
  const nav = root.createDiv({ cls: "tasktime-quick-nav" });
  const caption = nav.createSpan({ attr: { role: "status" } });
  const browse = nav.createEl("button", { type: "button" });
  const list = root.createDiv({ cls: "tasktime-category-picker" });
  const empty = root.createDiv({ cls: "tasktime-hint", attr: { role: "status" } });
  let browsing = startInTree;
  const expanded = new Set<ActivityColor>();
  const visible = choiceKeys(search, list);
  search.oninput = renderChoices;
  function identity(host: HTMLElement, rule: ActivityColor) {
    host.style.setProperty("--tt-tint", rule.color);
    const badge = host.createSpan({ cls: "tasktime-quick-badge", attr: { "aria-hidden": "true" } });
    addCategoryIcon(badge, rule.icon);
    const label = host.createSpan({ cls: "tasktime-quick-name", text: categoryLabel(rule) });
    const parent = parents.get(rule);
    if (parent && !host.classList.contains("tasktime-quick-leaf")) label.createEl("small", { text: parent });
  }
  function option(host: HTMLElement, rule: ActivityColor) {
    const { tag } = rule;
    const button = host.createEl("button", { attr: { title: tag } });
    if (host !== list) button.addClass("tasktime-quick-leaf");
    identity(button, rule);
    const parent = parents.get(rule);
    if (parent) button.setAttribute("aria-label", parent + " / " + categoryLabel(rule));
    button.onclick = () => select(rule);
  }
  const shortcuts = () => quickCategories(rules, data.quickCategoryOrder, data.hiddenQuickCategories);
  browse.onclick = () => {
    if (!search.value.trim()) browsing = !browsing;
    search.value = "";
    renderChoices();
  };
  function renderChoices() {
    const query = search.value.trim();
    const inTree = browsing && !query;
    list.empty();
    list.toggleClass("is-browsing", inTree);
    browse.setText(query ? "Clear search" : browsing ? "Favorites" : "All categories (" + rules.length + ")");
    if (inTree) {
      caption.setText("All categories");
      for (const { rule, children, ancestors } of tree) {
        if (ancestors.some(parent => !expanded.has(parent))) continue;
        const row = list.createDiv({ cls: "tasktime-quick-branch" });
        row.style.setProperty("--tt-depth", String(ancestors.length));
        if (children.length) {
          const open = expanded.has(rule);
          const toggle = row.createEl("button", { type: "button", attr: {
            "aria-expanded": String(open), "aria-label": (open ? "Collapse " : "Expand ") + categoryLabel(rule) } });
          setIcon(toggle, open ? "chevron-down" : "chevron-right");
          toggle.onclick = () => {
            const scroll = list.scrollTop;
            if (open) expanded.delete(rule);
            else expanded.add(rule);
            renderChoices();
            list.scrollTop = scroll;
            const focus = visible().find(item => item.title === rule.tag)?.previousElementSibling;
            if (focus?.instanceOf(HTMLElement)) focus.focus({ preventScroll: true });
          };
        } else row.createSpan();
        option(row, rule);
        if (children.length) row.createSpan({ text: String(children.length) });
      }
    } else {
      const choices = query ? tree.map(item => item.rule).filter(rule => matches(rule, query))
        .sort((a, b) => Number(categoryLabel(b).toLowerCase() === query.toLowerCase()) - Number(categoryLabel(a).toLowerCase() === query.toLowerCase()))
        : shortcuts();
      caption.setText(query ? choices.length + (choices.length === 1 ? " result" : " results") : "Favorites");
      for (const rule of choices) option(list, rule);
    }
    empty.hidden = !!list.childElementCount || !rules.length;
    empty.setText(query ? "No matching categories" : "Search or browse all categories. Manage favorites in Quick Add → Customize.");
    list.scrollTop = 0;
  }
  return { search, toolbar, nav, list, empty, parents, matches, identity, renderChoices,
    showFavorites: () => { browsing = false; } };
}
