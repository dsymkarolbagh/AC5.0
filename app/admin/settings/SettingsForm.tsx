"use client";
import { useActionState } from "react";
import { saveSettings } from "../actions";
import { Field, inputCls, Notice, Submit } from "@/components/ui/Form";

type Init = Record<string, string | boolean>;

export function SettingsForm({ initial: v }: { initial: Init }) {
  const [state, action] = useActionState(saveSettings, undefined);
  const text = (name: string, label: string, hint?: string, type = "text") => (
    <Field label={label} htmlFor={name} hint={hint}>
      <input id={name} name={name} type={type} defaultValue={String(v[name] ?? "")} className={inputCls} />
    </Field>
  );
  return (
    <form action={action} className="grid max-w-[720px] gap-8">
      <fieldset className="grid gap-4 border-2 border-navy bg-paper-2 p-5 shadow-print">
        <legend className="bg-navy px-2 font-display text-xl font-black text-paper">Registration</legend>
        <label className="flex min-h-11 items-center gap-3 font-semibold text-navy">
          <input type="checkbox" name="registration_open" defaultChecked={Boolean(v.registration_open)} className="size-5 accent-red" /> Registration is open
        </label>
        {text("team_cap", "Number of places", "16 for the full format.", "number")}
        {text("roster_lock_at", "Roster lock", "After this, team managers can't change their squads.", "datetime-local")}
        {text("upi_id", "UPI ID", "Shown on the registration page, e.g. name@okhdfcbank.")}
        {text("upi_qr_url", "UPI QR image link", "Leave empty to use the QR in public/payment/upi-qr.png, or paste an https:// link.", "url")}
      </fieldset>
      <fieldset className="grid gap-4 border-2 border-navy bg-paper-2 p-5 shadow-print">
        <legend className="bg-navy px-2 font-display text-xl font-black text-paper">Match day</legend>
        {text("calendar_end_at", "Finish time for “add to calendar”", undefined, "datetime-local")}
        {text("twitch_channel", "Twitch channel name", "Only the name. Leave empty to use cac_live.")}
        {text("gallery_url", "Photos & videos link", undefined, "url")}
      </fieldset>
      <fieldset className="grid gap-4 border-2 border-navy bg-paper-2 p-5 shadow-print">
        <legend className="bg-navy px-2 font-display text-xl font-black text-paper">Links & contact</legend>
        {text("acInstagram", "AC 5.0 crest links to", undefined, "url")}
        {text("dsymInstagram", "DSYM logo links to", undefined, "url")}
        {text("cacWebsite", "CAC website", undefined, "url")}
        {text("cacInstagram", "CAC Instagram", undefined, "url")}
        {text("contact_name", "Contact name")}
        {text("contact_phone", "Contact WhatsApp number", "+91 followed by 10 digits.", "tel")}
      </fieldset>
      <Notice state={state} />
      <div><Submit pending="Saving…">Save settings</Submit></div>
    </form>
  );
}
