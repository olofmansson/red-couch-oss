import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Star, Trash2, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { keys, useLists, useMe, useProfiles, useSetDefaultList, type List } from "@/lib/data";
import { canRemoveMember } from "@/lib/domain";

export const Route = createFileRoute("/_authenticated/lists")({
  head: () => ({
    meta: [
      { title: "Lists — Red Couch" },
      { name: "description", content: "Create, rename and share your watch lists." },
      { property: "og:title", content: "Lists — Red Couch" },
      { property: "og:description", content: "Create, rename and share your watch lists." },
    ],
  }),
  component: ListsPage,
});

function ListsPage() {
  const qc = useQueryClient();
  const { data: lists } = useLists();
  const [name, setName] = useState("");

  async function create() {
    if (!name.trim()) return;
    const { error } = await supabase.rpc("create_list", { _name: name.trim() });
    if (error) {
      toast.error(error.message);
      return;
    }
    setName("");
    qc.invalidateQueries({ queryKey: keys.lists });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 lg:pt-10">
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Lists</p>
      <h1 className="mt-1 text-4xl font-black sm:text-5xl">Your lists</h1>
      <p className="mt-2 text-muted-foreground">Everyone on a list can edit titles, rename it, share it and delete it.</p>

      <form
        className="mt-8 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void create();
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New list name" className="h-12 rounded-full" />
        <Button type="submit" className="h-12 rounded-full px-5" disabled={!name.trim()}>
          <Plus className="mr-1 h-4 w-4" /> Create
        </Button>
      </form>

      <div className="mt-8 space-y-4">
        {lists?.map((l) => <ListCard key={l.id} list={l} />)}
      </div>
    </div>
  );
}

function ListCard({ list }: { list: List }) {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const { data: profiles } = useProfiles();
  const [name, setName] = useState(list.name);
  const [email, setEmail] = useState("");
  const setDefault = useSetDefaultList();
  const isDefault = me?.default_list_id === list.id;
  const refresh = () => qc.invalidateQueries({ queryKey: keys.lists });

  async function rename() {
    if (!name.trim() || name === list.name) return;
    const { error } = await supabase.from("lists").update({ name: name.trim() }).eq("id", list.id);
    if (error) toast.error(error.message);
    refresh();
  }

  async function invite() {
    const e = email.trim().toLowerCase();
    if (!e) return;
    const { error } = await supabase.from("list_members").insert({ list_id: list.id, invited_email: e });
    if (error) {
      toast.error(error.code === "23505" ? "Already on this list" : error.message);
      return;
    }
    setEmail("");
    toast.success(`Shared with ${e}`);
    refresh();
    qc.invalidateQueries({ queryKey: keys.profiles });
  }

  async function removeMember(id: string, self: boolean) {
    const { error } = await supabase.from("list_members").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (self) toast(`You left “${list.name}”`);
    refresh();
  }

  async function del() {
    const { error } = await supabase.from("lists").delete().eq("id", list.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast(`Deleted “${list.name}”`);
    refresh();
  }

  return (
    <section className="glass rounded-3xl p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={rename} className="h-12 border-0 bg-transparent px-0 font-display text-2xl md:text-2xl font-bold shadow-none focus-visible:ring-0" aria-label="List name" />
        <Button
          variant="ghost"
          className="h-11 shrink-0"
          aria-pressed={isDefault}
          onClick={() => setDefault.mutate(isDefault ? null : list.id)}
          title={isDefault ? "Default list — click to unset" : "Make default"}
        >
          <Star className={isDefault ? "mr-1 h-4 w-4 fill-mustard text-mustard" : "mr-1 h-4 w-4"} />
          {isDefault ? "Default" : "Make default"}
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Delete list">
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete “{list.name}”?</AlertDialogTitle>
              <AlertDialogDescription>This removes the list and its titles, grades and comments for everyone on it.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={del} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Users className="h-4 w-4" /> {list.list_members.length > 1 ? "Shared" : "Personal"}
      </p>

      <ul className="mt-4 divide-y divide-border/60">
        {list.list_members.map((m) => {
          const p = profiles?.find((x) => x.id === m.user_id);
          const self = m.user_id === me?.id;
          const removable = canRemoveMember(list.list_members, m.id);
          return (
            <li key={m.id} className="flex min-h-12 items-center justify-between gap-3 py-1">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {p?.display_name ?? m.invited_email} {self && <span className="text-muted-foreground">(you)</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">{m.user_id ? m.invited_email : "Invited · appears when they sign in"}</p>
              </div>
              <Button
                variant="ghost"
                className="h-11 shrink-0"
                disabled={!removable}
                title={removable ? undefined : "A list needs at least one member. Delete the list instead."}
                onClick={() => removeMember(m.id, self)}
              >
                <UserMinus className="mr-1 h-4 w-4" /> {self ? "Leave" : "Remove"}
              </Button>
            </li>
          );
        })}
      </ul>

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void invite();
        }}
      >
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Share with email" className="h-11 rounded-full" />
        <Button type="submit" variant="secondary" className="h-11 rounded-full" disabled={!email.trim()}>Share</Button>
      </form>
    </section>
  );
}
