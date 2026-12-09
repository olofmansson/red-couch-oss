import { useEffect, useState } from "react";

const KEY = "red-couch:last-list";
const EVENT = "red-couch:last-list";

/** Remember the list last shown on Movies/Series for this browser tab. */
export function rememberList(id: string | undefined) {
  if (!id || typeof window === "undefined") return;
  if (sessionStorage.getItem(KEY) === id) return;
  sessionStorage.setItem(KEY, id);
  window.dispatchEvent(new Event(EVENT));
}

/** The remembered list id, read after hydration. */
export function useLastList(): string | undefined {
  const [id, setId] = useState<string | undefined>(undefined);
  useEffect(() => {
    const read = () => setId(sessionStorage.getItem(KEY) ?? undefined);
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, []);
  return id;
}
