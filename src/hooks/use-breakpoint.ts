import { useEffect, useState } from "react";

export type Breakpoint = "phone" | "tablet" | "desktop";

function read(): Breakpoint {
  const w = window.innerWidth;
  if (w < 768) return "phone";
  if (w < 1024) return "tablet";
  return "desktop";
}

/** Device class: phone < 768px, tablet < 1024px, otherwise desktop. */
export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>("desktop");
  useEffect(() => {
    const on = () => setBp(read());
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return bp;
}
