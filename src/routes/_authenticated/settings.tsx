import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, LogOut, Monitor, Moon, Plus, Sun, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { keys, useMe, useServices, type Profile, type Service } from "@/lib/data";
import { MOVIE_COLUMNS, SERIES_COLUMNS } from "@/lib/domain";
import { applyTheme } from "@/components/watch/AppShell";
import { cn } from "@/lib/utils";
import { useSignOut } from "@/hooks/use-sign-out";
import { readAuthRedirectMessage } from "@/lib/auth-redirect";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Profile & settings — Red Couch" },
      { name: "description", content: "Streaming services, columns, theme and account." },
      { property: "og:title", content: "Profile & settings — Red Couch" },
      { property: "og:description", content: "Streaming services, columns, theme and account." },
    ],
  }),
  component: SettingsPage,
});

function Section({ title, children, hint }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="glass rounded-3xl p-5 sm:p-6">
      <h2 className="text-2xl font-bold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function SettingsPage() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const signOut = useSignOut();

  async function patchMe(patch: Partial<Profile>) {
    if (!me) return;
    qc.setQueryData(keys.me, { ...me, ...patch });
    const { error } = await supabase.from("profiles").update(patch as never).eq("id", me.id);
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: keys.me });
  }


  if (!me) return <div className="p-10"><div className="shimmer h-10 w-60 rounded" /></div>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:pt-10">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Profile</p>
          <h1 className="mt-1 text-4xl font-black sm:text-5xl">Settings</h1>
        </div>
        <Button variant="outline" className="h-11 rounded-full md:hidden" onClick={signOut}>
          <LogOut className="mr-2 h-4 w-4" /> Sign out
        </Button>
      </div>

      <Section title="Theme">
        <div className="inline-flex rounded-full bg-muted p-1">
          {[
            { id: "light", label: "Light", icon: Sun },
            { id: "dark", label: "Dark", icon: Moon },
            { id: "system", label: "System", icon: Monitor },
          ].map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => {
                applyTheme(o.id);
                void patchMe({ theme: o.id });
              }}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium",
                me.theme === o.id ? "bg-primary text-primary-foreground" : "text-muted-foreground",
              )}
            >
              <o.icon className="h-4 w-4" /> {o.label}
            </button>
          ))}
        </div>
      </Section>

      <ServicesSection />

      <Section title="Columns" hint="Choose what the table shows on computer and tablet. Poster and title always show.">
        <div className="grid gap-8 sm:grid-cols-2">
          {(["movies", "series"] as const).map((kind) => {
            const cols = kind === "movies" ? MOVIE_COLUMNS : SERIES_COLUMNS;
            const hidden = me.hidden_columns?.[kind] ?? [];
            return (
              <div key={kind}>
                <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{kind === "movies" ? "Movies" : "Series"}</p>
                <ul>
                  {cols.map((c) => {
                    const on = !hidden.includes(c.id);
                    return (
                      <li key={c.id} className="flex min-h-11 items-center justify-between">
                        <Label htmlFor={`${kind}-${c.id}`}>{c.label}</Label>
                        <Switch
                          id={`${kind}-${c.id}`}
                          checked={on}
                          onCheckedChange={(v) => {
                            const next = v ? hidden.filter((h) => h !== c.id) : [...hidden, c.id];
                            void patchMe({ hidden_columns: { ...me.hidden_columns, [kind]: next } });
                          }}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Account">
        <AccountForm me={me} onSave={(display_name) => patchMe({ display_name })} />
      </Section>
    </div>
  );
}

function AccountForm({ me, onSave }: { me: Profile; onSave: (name: string) => void }) {
  const [name, setName] = useState(me.display_name ?? "");
  useEffect(() => setName(me.display_name ?? ""), [me.display_name]);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="dn">Name</Label>
        <Input id="dn" className="h-12" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== me.display_name && onSave(name.trim())} />
      </div>
      <div className="space-y-1.5">
        <Label>Email</Label>
        <EmailChange email={me.email} />
      </div>
    </div>
  );
}

function ServicesSection() {
  const qc = useQueryClient();
  const { data: services } = useServices();
  const [name, setName] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: keys.services });

  async function add() {
    if (!name.trim()) return;
    const { data: u } = await supabase.auth.getUser();
    const order = (services?.at(-1)?.sort_order ?? -1) + 1;
    const { error } = await supabase.from("services").insert({ user_id: u.user!.id, name: name.trim(), sort_order: order });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName("");
    refresh();
  }

  async function move(i: number, dir: -1 | 1) {
    if (!services) return;
    const a = services[i], b = services[i + dir];
    if (!a || !b) return;
    await Promise.all([
      supabase.from("services").update({ sort_order: b.sort_order }).eq("id", a.id),
      supabase.from("services").update({ sort_order: a.sort_order }).eq("id", b.id),
    ]);
    refresh();
  }

  return (
    <Section title="Streaming services" hint="Your dropdown on each title. “Not available” and “Unknown” are always there.">
      <ul className="space-y-2">
        {services?.map((s, i) => (
          <ServiceRow key={s.id} s={s} first={i === 0} last={i === services.length - 1} onMove={(d) => move(i, d)} onChange={refresh} />
        ))}
      </ul>
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Add a service" className="h-11 rounded-full" />
        <Button type="submit" variant="secondary" className="h-11 rounded-full" disabled={!name.trim()}>
          <Plus className="mr-1 h-4 w-4" /> Add
        </Button>
      </form>
    </Section>
  );
}

function ServiceRow({ s, first, last, onMove, onChange }: { s: Service; first: boolean; last: boolean; onMove: (d: -1 | 1) => void; onChange: () => void }) {
  const [name, setName] = useState(s.name);
  return (
    <li className="flex items-center gap-1 rounded-2xl bg-muted/60 pl-4">
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={async () => {
          if (name.trim() && name !== s.name) {
            await supabase.from("services").update({ name: name.trim() }).eq("id", s.id);
            onChange();
          }
        }}
        className="h-11 flex-1 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
        aria-label="Service name"
      />
      <Button variant="ghost" size="icon" className="h-11 w-11" disabled={first} onClick={() => onMove(-1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
      <Button variant="ghost" size="icon" className="h-11 w-11" disabled={last} onClick={() => onMove(1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-11 w-11"
        aria-label="Remove service"
        onClick={async () => {
          await supabase.from("services").delete().eq("id", s.id);
          onChange();
        }}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </li>
  );
}

function EmailChange({ email }: { email: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setPending(data.user?.new_email ?? null));
  }, [email]);

  useEffect(() => {
    const msg = readAuthRedirectMessage();
    if (!msg) return;
    if (msg.kind === "half") toast.info("One link done. Now open the link sent to your other email address.", { duration: 10000 });
    else if (msg.kind === "done") toast.success(`Email changed to ${email}.`);
    else toast.error(msg.text);
    window.history.replaceState(null, "", window.location.pathname);
  }, [email]);

  async function submit() {
    const next = value.trim().toLowerCase();
    if (!next || next === email.toLowerCase()) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ email: next }, { emailRedirectTo: `${window.location.origin}/settings` });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setPending(next);
    setEditing(false);
    setValue("");
    toast.success("Links sent. Open the link in both inboxes to finish.");
  }

  async function cancel() {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ email });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setPending(null);
    toast.success("Email change cancelled.");
  }

  return (
    <div className="space-y-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{email}</p>
        {!editing && !pending && (
          <Button variant="outline" className="h-11 rounded-full" onClick={() => setEditing(true)}>
            Change
          </Button>
        )}
      </div>
      {pending && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/60 p-3">
          <p className="text-sm">
            Changing to <strong>{pending}</strong>. Open the confirmation link in <strong>both</strong> inboxes: {email} and {pending}.
          </p>
          <Button variant="ghost" className="h-11 rounded-full" disabled={busy} onClick={() => void cancel()}>
            Cancel change
          </Button>
        </div>
      )}
      {editing && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <Input type="email" autoFocus value={value} onChange={(e) => setValue(e.target.value)} placeholder="New email" className="h-11 rounded-full" aria-label="New email" />
          <Button type="submit" className="h-11 rounded-full" disabled={busy || !value.trim()}>Send links</Button>
          <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={() => setEditing(false)}>Cancel</Button>
        </form>
      )}
    </div>
  );
}
