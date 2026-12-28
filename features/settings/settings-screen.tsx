"use client";

import { useSearchParams } from "next/navigation";
import { Settings, type SettingsSection } from "@/components/screens/settings";
import { useSession } from "@/features/auth/session";
import { ScreenState } from "@/features/shell/screen-state";
import { useResource } from "@/lib/use-resource";
import { useSaver } from "@/lib/use-saver";
import { settingsService } from "./service";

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

/**
 * Account and workspace settings. Every change the screen makes is stored
 * through the settings service, undo included; the open section lives in
 * `?section=` so a reload or a link lands on it.
 */
export function SettingsScreen() {
  const params = useSearchParams();
  const asked = params.get("section");
  const settings = useResource(load);
  const save = useSaver(settings.reload);
  const { updateUser } = useSession();
  return (
    <ScreenState resource={settings}>
      {(data) => (
        <Settings
          {...data}
          className="h-full rounded-none border-0"
          initialSection={isSection(asked) ? asked : DEFAULT_SECTION}
          onAddPasskey={(passkey) => save(() => settingsService.addPasskey(passkey))}
          onCancelDeletion={() => save(() => settingsService.cancelDeletion())}
          onCancelInvite={(email) => save(() => settingsService.cancelInvite(email))}
          onCancelInviteUndo={(invite) => save(() => settingsService.restoreInvite(invite))}
          onInvite={(invites) => save(() => settingsService.invite(invites))}
          onRemoveMember={(email) => save(() => settingsService.removeMember(email))}
          onRemoveMemberUndo={(member) => save(() => settingsService.restoreMember(member))}
          onRemovePasskey={(id) => save(() => settingsService.removePasskey(id))}
          onRemovePasskeyUndo={(passkey) => save(() => settingsService.restorePasskey(passkey))}
          onResendInvite={(email) => save(() => settingsService.resendInvite(email))}
          onRoleChange={(email, role) => save(() => settingsService.changeRole(email, role))}
          onSave={(_, values) => save(async () => {
            await settingsService.save(values);
            await updateUser({ email: values.email, name: values.name });
          })}
          onScheduleDeletion={() => save(() => settingsService.scheduleDeletion())}
          onSectionChange={showSection}
          onSignOut={(ids) => save(() => settingsService.signOut(ids))}
          onSignOutUndo={(sessions) => save(() => settingsService.restoreSessions(sessions))}
        />
      )}
    </ScreenState>
  );
}
