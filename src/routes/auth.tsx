import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { readAuthRedirectMessage } from "@/lib/auth-redirect";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Red Couch" },
      { name: "description", content: "Sign in to your shared watch list." },
      { property: "og:title", content: "Sign in — Red Couch" },
      { property: "og:description", content: "Sign in to your shared watch list." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const msg = readAuthRedirectMessage();
    if (msg?.kind === "half") toast.info("One link done. Now open the link sent to your other email address.", { duration: 10000 });
    else if (msg?.kind === "done") toast.success("Your email change is confirmed. Sign in with your new email.");
    else if (msg) toast.error(msg.text);
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/movies", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) navigate({ to: "/movies", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name } },
        });
        if (error) throw error;
        setSent(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) toast.error("Google sign-in failed");
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-tomato lg:block">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
          className="absolute -left-24 top-[8%] h-[26rem] w-[26rem] rounded-full bg-mustard"
        />
        <div className="absolute bottom-0 right-0 h-1/4 w-1/3 bg-teal" />
        <div className="relative flex h-full flex-col justify-end p-14 text-cream">
          <p className="text-xs font-semibold uppercase tracking-[0.4em]">A two-seat production</p>
          <h1 className="mt-4 font-display text-8xl font-black leading-[0.9]">Red<br />Couch</h1>
          <p className="mt-6 max-w-xs text-lg opacity-90">What to watch, what you've seen, and where to find it.</p>
        </div>
      </div>

      <div className="safe-top flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <div className="mb-3 h-14 w-14 rounded-full bg-tomato" />
            <h1 className="font-display text-5xl font-black leading-none">Red Couch</h1>
          </div>
          {sent ? (
            <div className="space-y-3">
              <h2 className="text-3xl font-bold">Check your email</h2>
              <p className="text-muted-foreground">We sent a confirmation link to {email}. Open it to finish signing up.</p>
              <Button variant="ghost" onClick={() => { setSent(false); setMode("in"); }}>Back to sign in</Button>
            </div>
          ) : (
            <>
              <h2 className="text-3xl font-bold">{mode === "in" ? "Welcome back" : "Create your profile"}</h2>
              <p className="mt-1 text-muted-foreground">
                {mode === "in" ? "Sign in to see your lists." : "Lists shared with your email appear automatically."}
              </p>
              <Button variant="outline" className="mt-8 h-12 w-full rounded-full" onClick={google}>
                Continue with Google
              </Button>
              <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={submit} className="space-y-4">
                {mode === "up" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Name</Label>
                    <Input id="name" className="h-12" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" className="h-12" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" className="h-12" minLength={6} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                <Button type="submit" disabled={busy} className="h-12 w-full rounded-full text-base">
                  {busy ? "One moment…" : mode === "in" ? "Sign in" : "Create account"}
                </Button>
              </form>
              <button
                type="button"
                className="mt-6 min-h-11 w-full text-sm text-muted-foreground hover:text-foreground"
                onClick={() => setMode(mode === "in" ? "up" : "in")}
              >
                {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
