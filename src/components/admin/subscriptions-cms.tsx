import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { openPaymentProof } from "@/lib/billing.functions";
import { money, overviewQuery, planName, PLAN_NAMES, type BillingOverview, type BillingPlan } from "@/lib/billing";
import { BrandLoader } from "@/components/brand-loader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { attempt, ConfirmDialog, field, Labelled, area, type Confirmation } from "@/components/admin/music/shared";

const STATUS: Record<string, string> = { submitted: "Waiting", paid: "Paid", declined: "Declined", refunded: "Refunded", expired: "Closed", pending: "Unfinished", failed: "Failed", review: "Needs a look" };
const day = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function SubscriptionsCms() {
  const client = useQueryClient();
  const data = useQuery(overviewQuery);
  const refresh = () => client.invalidateQueries({ queryKey: ["billing"] });
  if (data.isPending) return <BrandLoader variant="section" label="Loading subscriptions" />;
  if (data.isError) return <div className="rounded-xl border border-border p-8 text-center"><p>Subscriptions didn't load.</p><Button className="mt-4 h-11" onClick={() => void data.refetch()}>Try again</Button></div>;
  const o = data.data;
  return (
    <div className="space-y-10">
      <div><h2 className="text-lg font-semibold">Subscriptions</h2><p className="text-sm text-muted-foreground">One plan opens everything Premium on Lettflix and LETT Music.</p>
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">{([["Paying now", o.paid], ["On free trial", o.trial], ["Payments to check", o.waiting]] as const).map(([label, n]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-2xl font-bold tabular-nums">{n}</dd></div>)}</dl></div>
      <Payments onChanged={refresh} />
      <Prices plans={o.plans} onChanged={refresh} />
      <Settings key={`${o.open}${o.espees}${o.username}${o.wallet}`} value={o} onChanged={refresh} />
    </div>
  );
}

function Payments({ onChanged }: { onChanged: () => Promise<void> }) {
  const [status, setStatus] = useState("submitted"), [search, setSearch] = useState("");
  const [picture, setPicture] = useState<{ url: string | null; name: string } | null>(null);
  const [reason, setReason] = useState<{ id: string; kind: "decline" | "refund"; label: string; text: string } | null>(null);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const openProof = useServerFn(openPaymentProof);
  const list = useQuery({ queryKey: ["billing", "admin", "payments", status, search], meta: { persist: false }, queryFn: async () => { const { data, error } = await supabase.rpc("billing_admin_payments", { _status: status, _search: search }); if (error) throw new Error(error.message); return data; } });
  return (
    <section>
      <h3 className="font-semibold">Payments</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]"><input type="search" aria-label="Search payments" placeholder="Name, email, KingsChat or receipt" className={field} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Payment status" className={field} value={status} onChange={(e) => setStatus(e.target.value)}><option value="submitted">Waiting</option><option value="paid">Paid</option><option value="declined">Declined</option><option value="refunded">Refunded</option><option value="">All</option></select></div>
      {list.isError ? <p className="mt-4">Payments didn't load. <Button variant="link" onClick={() => void list.refetch()}>Try again</Button></p> : !list.data?.length ? <p className="mt-4 text-sm text-muted-foreground">{list.isPending ? "Loading…" : status === "submitted" && !search ? "Nothing to check." : "No payments found."}</p> : (
        <ul className="mt-3 divide-y divide-border">{list.data.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
            <div className="min-w-0 flex-1 basis-64"><p className="font-medium">{money(p.amount_minor, p.currency)}, {planName(p.plan_id)} <span className="text-sm font-normal text-muted-foreground">{STATUS[p.status] ?? p.status}</span></p>
              <p className="break-words text-sm">{[p.payer_name, p.payer_kingschat && `KingsChat ${p.payer_kingschat}`].filter(Boolean).join(", ")}</p>
              <p className="break-words text-sm text-muted-foreground">{p.email}. {day(p.created_at)}. <span data-allow-copy>{p.reference}</span></p>{p.note && <p className="text-sm">Reason: {p.note}</p>}</div>
            {p.has_proof && <Button variant="outline" className="h-11" onClick={() => void openProof({ data: { orderId: p.id } }).then(({ url }) => setPicture({ url, name: p.payer_name ?? p.email }), () => setPicture({ url: null, name: p.email }))}>View proof</Button>}
            {p.status === "submitted" && <><Button className="h-11" onClick={() => setConfirm({ title: `Approve ${money(p.amount_minor, p.currency)} from ${p.payer_name ?? p.email}?`, body: "Approve only after you see this amount in your Espees wallet. Their plan starts straight away.", action: "Approve payment", run: async () => { if (await attempt(() => supabase.rpc("billing_admin_decide", { _order_id: p.id, _approve: true }), "Approved. Their plan has started")) await onChanged(); } })}>Approve</Button>
              <Button variant="ghost" className="h-11" onClick={() => setReason({ id: p.id, kind: "decline", label: p.payer_name ?? p.email, text: "" })}>Decline</Button></>}
            {p.status === "paid" && p.provider !== "google" && <Button variant="ghost" className="h-11" onClick={() => setReason({ id: p.id, kind: "refund", label: p.payer_name ?? p.email, text: "" })}>Record refund</Button>}
          </li>))}</ul>)}
      <ConfirmDialog value={confirm} onClose={() => setConfirm(null)} />
      <Dialog open={!!picture} onOpenChange={(open) => { if (!open) setPicture(null); }}><DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto"><DialogHeader><DialogTitle>Proof from {picture?.name}</DialogTitle><DialogDescription>A picture can be edited. Check the payment in your Espees wallet too.</DialogDescription></DialogHeader>{picture?.url ? <img src={picture.url} alt="Proof of payment" className="w-full rounded-md" /> : <p>The picture didn't open. Close this and try again.</p>}</DialogContent></Dialog>
      <Dialog open={!!reason} onOpenChange={(open) => { if (!open) setReason(null); }}><DialogContent><DialogHeader><DialogTitle>{reason?.kind === "refund" ? "Record a refund" : "Decline this payment"}</DialogTitle><DialogDescription>{reason?.kind === "refund" ? `Send the Espees back to ${reason.label} yourself first. This removes the unused time from their plan.` : `${reason?.label} will see your reason and can send a new proof.`}</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (!reason) return; const ok = await attempt(() => (reason.kind === "refund" ? supabase.rpc("billing_admin_refund", { _order_id: reason.id, _reason: reason.text }) : supabase.rpc("billing_admin_decide", { _order_id: reason.id, _approve: false, _reason: reason.text })), reason.kind === "refund" ? "Refund recorded" : "Declined"); if (ok) { setReason(null); await onChanged(); } }}>
          <Labelled label="Reason"><textarea required maxLength={500} className={area} value={reason?.text ?? ""} onChange={(e) => setReason((r) => r && { ...r, text: e.target.value })} /></Labelled><Button type="submit" className="h-11">{reason?.kind === "refund" ? "Record refund" : "Decline payment"}</Button></form></DialogContent></Dialog>
    </section>
  );
}

function Prices({ plans, onChanged }: { plans: BillingPlan[]; onChanged: () => Promise<void> }) {
  const [edit, setEdit] = useState<Record<string, string>>({});
  return (
    <section className="max-w-2xl"><h3 className="font-semibold">Prices in Espees</h3><p className="mt-1 text-sm text-muted-foreground">A new price applies to new payments only. Current subscribers are told straight away.</p>
      <div className="mt-3 space-y-3">{plans.map((p) => { const text = edit[p.id] ?? String(p.esp / 100), next = Math.round(Number(text) * 100); return (
        <form key={p.id} className="flex items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await attempt(() => supabase.rpc("billing_admin_set_price", { _plan_id: p.id, _esp: next }), "Price saved")) { setEdit((v) => { const { [p.id]: _, ...rest } = v; return rest; }); await onChanged(); } }}>
          <div className="flex-1"><Labelled label={PLAN_NAMES[p.id]}><input type="number" min={0.01} step={0.01} required className={field} value={text} onChange={(e) => setEdit((v) => ({ ...v, [p.id]: e.target.value }))} /></Labelled></div><Button className="h-11" disabled={next === p.esp || !(next > 0)}>Save</Button></form>); })}</div></section>
  );
}

function Settings({ value, onChanged }: { value: BillingOverview; onChanged: () => Promise<void> }) {
  const [username, setUsername] = useState(value.username ?? ""), [wallet, setWallet] = useState(value.wallet ?? "");
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const save = async (next: { open?: boolean; espees?: boolean }, done: string) => { if (await attempt(() => supabase.rpc("billing_admin_settings", { _open: next.open ?? value.open, _espees: next.espees ?? value.espees, _username: username, _wallet: wallet }), done)) await onChanged(); };
  return (
    <section className="max-w-2xl"><h3 className="font-semibold">Your Espees wallet</h3><p className="mt-1 text-sm text-muted-foreground">Customers send payments here. Check every character.</p>
      <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); void save({}, "Wallet saved"); }}>
        <Labelled label="Espees username"><input className={field} maxLength={80} value={username} onChange={(e) => setUsername(e.target.value)} /></Labelled><Labelled label="Wallet address" hint="Starts with 0x and has 42 characters"><input className={field} maxLength={42} spellCheck={false} value={wallet} onChange={(e) => setWallet(e.target.value)} /></Labelled>
        <Button className="h-11" disabled={username === (value.username ?? "") && wallet === (value.wallet ?? "")}>Save wallet</Button></form>
      <div className="mt-8 space-y-2"><h3 className="font-semibold">Opening</h3>
        <label className="flex min-h-11 items-center justify-between gap-4 text-sm"><span>Take Espees payments<span className="block text-muted-foreground">Until plans are open, only you can try it, on the Pricing page.</span></span><Switch checked={value.espees} onCheckedChange={(on) => void save({ espees: on }, on ? "Espees payments are on" : "Espees payments are off")} /></label>
        <label className="flex min-h-11 items-center justify-between gap-4 text-sm"><span>Paid plans are open to everyone<span className="block text-muted-foreground">Premium films, podcasts, radio, channels and lyrics lock for people without a plan.</span></span><Switch checked={value.open} onCheckedChange={(on) => setConfirm(on ? { title: "Open paid plans?", body: "Everything marked Premium locks for people without a plan or trial, and Pricing shows your prices. Older Android app versions can't play Premium items. You can close it again here.", action: "Open paid plans", run: () => save({ open: true }, "Paid plans are open") } : { title: "Close paid plans?", body: "Premium films, podcasts and radio become free to play again, and nobody can start a new plan.", action: "Close paid plans", run: () => save({ open: false }, "Paid plans are closed") })} /></label></div>
      <ConfirmDialog value={confirm} onClose={() => setConfirm(null)} />
    </section>
  );
}
