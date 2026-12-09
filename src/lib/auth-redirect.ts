export type AuthRedirectMessage =
  | { kind: "half"; text: string }
  | { kind: "done"; text: string }
  | { kind: "error"; text: string };

/** Parse the message the sign-in service puts in the URL after a confirmation link. */
export function parseAuthRedirect(hash: string, search = ""): AuthRedirectMessage | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const q = new URLSearchParams(search);
  const err = p.get("error_description") ?? q.get("error_description");
  if (err) return { kind: "error", text: err };
  const message = p.get("message") ?? q.get("message");
  if (message && /other email/i.test(message)) return { kind: "half", text: message };
  if ((p.get("type") ?? q.get("type")) === "email_change") return { kind: "done", text: "Email changed" };
  return null;
}

export function readAuthRedirectMessage(): AuthRedirectMessage | null {
  if (typeof window === "undefined") return null;
  return parseAuthRedirect(window.location.hash, window.location.search);
}
