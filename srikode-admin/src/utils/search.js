/** Opens the quick search (components/CommandPalette.jsx) from anywhere. */
export const OPEN_SEARCH_EVENT = "sk-open-search";
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
