/** Kids profiles may discover only content explicitly categorized for children. */
export function isChildrenCategory(category: string | null | undefined): boolean {
  return /\b(kid|kids|child|children|childrens)\b/i.test(category?.trim() ?? "");
}

export function filterForViewer<T extends { category: string | null }>(items: T[], kids: boolean): T[] {
  return kids ? items.filter((item) => isChildrenCategory(item.category)) : items;
}

export function canOpenForViewer(item: { category: string }, kids: boolean): boolean {
  return !kids || isChildrenCategory(item.category);
}

const KIDS_PATHS = ["/", "/channels", "/movies", "/series", "/documentaries", "/podcasts", "/music", "/radio", "/profile", "/profiles", "/account", "/auth"];

export function isKidsViewerPath(pathname: string): boolean {
  return KIDS_PATHS.some((path) => path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`));
}
