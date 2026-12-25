import { useSearchParams } from "react-router-dom";

/**
 * Tab bar for pages that hold several views. The open tab lives in the address (?tab=...),
 * so links and the browser's back button work. The first tab has no ?tab.
 * tabs: [{ id, label, icon, hint?, badge? }]
 */
export function useTab(tabs) {
  const [params, setParams] = useSearchParams();
  const current = tabs.find((t) => t.id === params.get("tab")) || tabs[0];
  const select = (id) => setParams(id === tabs[0].id ? {} : { tab: id }, { replace: true });
  return [current, select];
}
