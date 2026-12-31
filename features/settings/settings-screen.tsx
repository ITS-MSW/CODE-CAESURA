"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "@/components/base/toast";
import { Settings, type SettingsSection } from "@/components/screens/settings";
import { useSession } from "@/features/auth/session";
import { ScreenState } from "@/features/shell/screen-state";
import { SettingsFrame } from "./settings-bar";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { CardDialog } from "./card-dialog";
import { PlanDialog } from "./plan-dialog";
import { settingsService, type SettingsBilling, type SettingsData, type SettingsInvoice } from "./service";

const load = () => settingsService.load();
const SECTIONS = new Set<string>(["profile", "preferences", "notifications", "security", "general", "members", "billing"] satisfies SettingsSection[]);
const DEFAULT_SECTION: SettingsSection = "profile";
const isSection = (value: string | null): value is SettingsSection => value !== null && SECTIONS.has(value);

// The native history API keeps useSearchParams in sync without a round trip.
const showSection = (section: SettingsSection) => {
  const url = new URL(window.location.href);
  if (section === DEFAULT_SECTION) url.searchParams.delete("section");
  else url.searchParams.set("section", section);
  window.history.replaceState(null, "", url);
};

/** Hands a file to the browser to save, under its own name. */
function download(file: Blob, name: string) {
  const href = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { download: name, href });
  link.click();
  // The browser has the file once the click is handled.
  setTimeout(() => URL.revokeObjectURL(href), 0);
}

/**
 * Account and workspace settings. Every change the screen makes is stored
 * through the settings service, undo included; the open section lives in
 * `?section=` so a reload or a link lands on it. Billing's plan and card
 * open their own dialogs, and invoices download as PDF files.
 */
export function SettingsScreen() {
  const params = useSearchParams();
  const asked = params.get("section");
  const settings = useResource(load);
  return (
    <SettingsFrame page="account">
      <ScreenState resource={settings}>{(data) => <Loaded data={data} initialSection={isSection(asked) ? asked : DEFAULT_SECTION} reload={settings.reload} />}</ScreenState>
    </SettingsFrame>
  );
}

function Loaded({ data, initialSection, reload }: { data: SettingsData; initialSection: SettingsSection; reload: () => void }) {
  const save = useSaver(reload);
  const { updateUser } = useSession();
  // The screen reads billing and its invoices straight from props, so a plan or card change shows without a reload.
  const [billing, setBilling] = React.useState<SettingsBilling>(data.billing);
  const [invoices, setInvoices] = React.useState<SettingsInvoice[]>(data.invoices);
  const [dialog, setDialog] = React.useState<"plan" | "card" | null>(null);
  const fetching = React.useRef(false);

  const downloadInvoice = async (id: string) => {
    if (fetching.current) return;
    fetching.current = true;
    try {
      download(await settingsService.invoiceFile(id), `${id}.pdf`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That invoice didn't download.");
    } finally {
      fetching.current = false;
    }
  };

  return (
    <>
      <Settings
        {...data}
        billing={billing}
        className="h-full rounded-none border-0"
        initialSection={initialSection}
        invoices={invoices}
        onAddPasskey={(passkey) => save(() => settingsService.addPasskey(passkey))}
        onCancelDeletion={() => save(() => settingsService.cancelDeletion())}
        onCancelInvite={(email) => save(() => settingsService.cancelInvite(email))}
        onCancelInviteUndo={(invite) => save(() => settingsService.restoreInvite(invite))}
        onChangePlan={() => setDialog("plan")}
        onDownloadInvoice={downloadInvoice}
        onInvite={(invites) => save(() => settingsService.invite(invites))}
        onRemoveMember={(email) => save(() => settingsService.removeMember(email))}
        onRemoveMemberUndo={(member) => save(() => settingsService.restoreMember(member))}
        onRemovePasskey={(id) => save(() => settingsService.removePasskey(id))}
        onRemovePasskeyUndo={(passkey) => save(() => settingsService.restorePasskey(passkey))}
        onResendInvite={(email) => save(() => settingsService.resendInvite(email))}
        onRoleChange={(email, role) => save(() => settingsService.changeRole(email, role))}
        onSave={(_, values) =>
          save(async () => {
            await settingsService.save(values);
            await updateUser({ email: values.email, name: values.name });
          })
        }
        onScheduleDeletion={(deletion) => save(() => settingsService.scheduleDeletion(deletion))}
        onSectionChange={showSection}
        onSignOut={(ids) => save(() => settingsService.signOut(ids))}
        onSignOutUndo={(sessions) => save(() => settingsService.restoreSessions(sessions))}
        onUpdateCard={() => setDialog("card")}
      />
      <PlanDialog
        onChanged={(change) => {
          setBilling({ ...change.billing, renews: billing.renews });
          setInvoices(change.invoices);
          toast.success(change.charged ? `${change.billing.plan} plan, ${change.charged.amount} charged` : `${change.billing.plan} plan, ${change.billing.seats === 1 ? "1 seat" : `${change.billing.seats} seats`}`);
        }}
        onOpenChange={(open) => setDialog(open ? "plan" : null)}
        open={dialog === "plan"}
      />
      <CardDialog
        onOpenChange={(open) => setDialog(open ? "card" : null)}
        onSaved={(next) => {
          setBilling((b) => ({ ...b, card: next.card }));
          toast.success(`${next.card} on file`);
        }}
        open={dialog === "card"}
      />
    </>
  );
}
