import { describe, expect, it } from "vitest";
import { parseAuthRedirect } from "@/lib/auth-redirect";

describe("parseAuthRedirect", () => {
  it("first of two email-change links is half done", () => {
    expect(parseAuthRedirect("#message=Confirmation+link+accepted.+Please+proceed+to+confirm+link+sent+to+the+other+email")?.kind).toBe("half");
  });
  it("second link completes the change", () => {
    expect(parseAuthRedirect("#access_token=x&type=email_change")?.kind).toBe("done");
  });
  it("expired link is an error", () => {
    expect(parseAuthRedirect("#error=access_denied&error_description=Email+link+is+invalid+or+has+expired")).toEqual({ kind: "error", text: "Email link is invalid or has expired" });
  });
  it("plain page has no message", () => {
    expect(parseAuthRedirect("")).toBeNull();
  });
});
