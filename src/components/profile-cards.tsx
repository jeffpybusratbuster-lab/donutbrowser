import { invoke } from "@tauri-apps/api/core";
import * as React from "react";
import { useTranslation } from "react-i18next";
import { saveProfileNote } from "@/components/profile-note/note-editor";
import { Button } from "@/components/ui/button";
import { translateBackendError } from "@/lib/backend-errors";
import { noteColor, noteIcon, notePlainText } from "@/lib/note-format";
import { formatTimeAgo } from "@/lib/relative-time";
import { showErrorToast } from "@/lib/toast-utils";
import type {
  BrowserProfile,
  ProfileGroup,
  ProfileStatus,
  StoredProxy,
} from "@/types";

/**
 * Donut Kita card view: the profile list as cards with a summary dashboard.
 * Notes stay one line until opened so cards never get crowded.
 */

const ACCENTS = [
  "#7c3aed",
  "#db2777",
  "#0891b2",
  "#059669",
  "#d97706",
  "#2563eb",
  "#dc2626",
  "#334155",
];

function accentOf(profile: BrowserProfile): string {
  if (profile.window_color) return profile.window_color;
  let hash = 0;
  for (const ch of profile.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return ACCENTS[hash % ACCENTS.length];
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

async function fileToAvatarDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  const scale = Math.max(size / bitmap.width, size / bitmap.height);
  const w = bitmap.width * scale;
  const h = bitmap.height * scale;
  ctx.drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export interface ProfileCardsProps {
  profiles: BrowserProfile[];
  allProfiles: BrowserProfile[];
  groups: ProfileGroup[];
  statuses: ProfileStatus[];
  proxies: StoredProxy[];
  runningProfiles: Set<string>;
  onLaunchProfile: (profile: BrowserProfile) => void;
  onKillProfile: (profile: BrowserProfile) => void;
}

export function ProfileCards({
  profiles,
  allProfiles,
  groups,
  statuses,
  proxies,
  runningProfiles,
  onLaunchProfile,
  onKillProfile,
}: ProfileCardsProps) {
  const { t, i18n } = useTranslation();
  const [full, setFull] = React.useState(
    () => localStorage.getItem("donut-kita.cardDensity") === "full",
  );
  const [openNote, setOpenNote] = React.useState<string | null>(null);
  const [editingNote, setEditingNote] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");
  const fileInputs = React.useRef(new Map<string, HTMLInputElement>());
  const [backupMsg, setBackupMsg] = React.useState("");
  const runBackup = React.useCallback(
    async (manual: boolean) => {
      try {
        const result = await invoke<{ path: string; files: number }>(
          "create_local_backup",
        );
        localStorage.setItem("donut-kita.lastBackup", String(Date.now()));
        if (manual) {
          setBackupMsg(t("donutKita.backupDone", { count: result.files }));
        }
      } catch (error) {
        if (manual) showErrorToast(translateBackendError(t, error));
      }
    },
    [t],
  );
  // Automatic backup: once a day, metadata/settings only (safe while a
  // profile runs; browser folders are never copied).
  React.useEffect(() => {
    const last = Number(localStorage.getItem("donut-kita.lastBackup") ?? 0);
    if (Date.now() - last > 24 * 60 * 60 * 1000) void runBackup(false);
  }, [runBackup]);

  const groupName = (id?: string) =>
    groups.find((g) => g.id === id)?.name ?? t("donutKita.noGroup");
  const proxyName = (profile: BrowserProfile) =>
    profile.proxy_id
      ? (proxies.find((p) => p.id === profile.proxy_id)?.name ??
        t("donutKita.proxy"))
      : profile.vpn_id
        ? "VPN"
        : t("donutKita.noProxy");
  const statusOf = (profile: BrowserProfile) =>
    statuses.find((s) => s.id === profile.status_id) ?? null;
  const problemCount = allProfiles.filter((p) => {
    const name = statusOf(p)?.name.toLowerCase() ?? "";
    return name.includes("checkpoint") || name.includes("bermasalah");
  }).length;

  const setDensity = (value: boolean) => {
    setFull(value);
    localStorage.setItem("donut-kita.cardDensity", value ? "full" : "compact");
  };

  const saveNote = async (profile: BrowserProfile) => {
    try {
      await saveProfileNote(profile.id, {
        text: draft,
        icon: noteIcon(profile.note_icon),
        color: noteColor(profile.note_color),
      });
      setEditingNote(null);
    } catch (error) {
      showErrorToast(translateBackendError(t, error));
    }
  };

  const setStatus = async (profile: BrowserProfile, statusId: string) => {
    try {
      await invoke("bulk_update_profiles", {
        profileIds: [profile.id],
        patch: { status_id: statusId || null },
      });
    } catch (error) {
      showErrorToast(translateBackendError(t, error));
    }
  };

  const changeAvatar = async (profile: BrowserProfile, file?: File) => {
    if (!file) return;
    try {
      const avatarDataUrl = await fileToAvatarDataUrl(file);
      await invoke("update_profile_avatar", {
        profileId: profile.id,
        avatarDataUrl,
      });
    } catch (error) {
      showErrorToast(translateBackendError(t, error));
    }
  };

  const stats: Array<[number, string]> = [
    [allProfiles.length, t("donutKita.totalProfiles")],
    [runningProfiles.size, t("donutKita.running")],
    [problemCount, t("donutKita.problem")],
    [groups.length, t("donutKita.groups")],
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4">
      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map(([value, label]) => (
          <div
            key={label}
            className="rounded-xl border border-border bg-card px-3 py-2"
          >
            <div className="text-lg font-bold leading-tight">{value}</div>
            <div className="text-xs text-muted-foreground">{label}</div>
          </div>
        ))}
      </div>
      <div className="mb-3 flex items-center justify-end gap-2">
        <span className="text-xs text-muted-foreground">
          {t("donutKita.density")}
        </span>
        <Button
          size="sm"
          variant={full ? "soft" : "default"}
          onClick={() => setDensity(false)}
        >
          {t("donutKita.compact")}
        </Button>
        <Button
          size="sm"
          variant={full ? "default" : "soft"}
          onClick={() => setDensity(true)}
        >
          {t("donutKita.full")}
        </Button>
      </div>
      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        <Button size="sm" variant="soft" onClick={() => void runBackup(true)}>
          {t("donutKita.backupNow")}
        </Button>
        <span>{backupMsg || t("donutKita.autoBackup")}</span>
      </div>
      {profiles.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {t("donutKita.empty")}
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
          {profiles.map((profile) => {
            const running = runningProfiles.has(profile.id);
            const status = statusOf(profile);
            const note = profile.note ? notePlainText(profile.note) : "";
            const noteOpen = full || openNote === profile.id;
            const editing = editingNote === profile.id;
            return (
              <div
                key={profile.id}
                className="rounded-2xl border border-border bg-card p-4"
                style={{ borderTop: `3px solid ${accentOf(profile)}` }}
              >
                <button
                  type="button"
                  title={t("donutKita.changePhoto")}
                  className="grid size-13 cursor-pointer place-items-center overflow-hidden rounded-full text-base font-bold text-white"
                  style={{ background: accentOf(profile) }}
                  onClick={() => fileInputs.current.get(profile.id)?.click()}
                >
                  {profile.avatar_data_url ? (
                    <img
                      src={profile.avatar_data_url}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    initials(profile.name)
                  )}
                </button>
                <input
                  ref={(el) => {
                    if (el) fileInputs.current.set(profile.id, el);
                  }}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    void changeAvatar(profile, event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <div className="mt-2 truncate text-base font-bold">
                  {profile.name}
                </div>
                <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                  <div>
                    <span
                      className="mr-1.5 inline-block size-2 rounded-full"
                      style={{
                        background: running
                          ? "var(--success)"
                          : (status?.color ?? "var(--warning)"),
                      }}
                    />
                    {running
                      ? t("donutKita.runningNow")
                      : (status?.name ??
                        (profile.last_launch
                          ? t("donutKita.active")
                          : t("donutKita.neverOpened")))}
                  </div>
                  <div>
                    {groupName(profile.group_id)} ·{" "}
                    {profile.last_launch
                      ? formatTimeAgo(
                          profile.last_launch,
                          Date.now(),
                          i18n.language,
                        )
                      : t("donutKita.neverOpened")}
                  </div>
                  <div>{proxyName(profile)}</div>
                </div>

                {editing ? (
                  <div className="mt-3">
                    <textarea
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      placeholder={t("donutKita.notePlaceholder")}
                      className="min-h-20 w-full resize-y rounded-lg border border-border bg-background p-2 text-sm"
                    />
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" onClick={() => void saveNote(profile)}>
                        {t("common.buttons.save")}
                      </Button>
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => setEditingNote(null)}
                      >
                        {t("common.buttons.cancel")}
                      </Button>
                    </div>
                  </div>
                ) : noteOpen ? (
                  <div className="mt-3 rounded-lg border border-dashed border-border bg-foreground/5 p-2 text-xs">
                    <div className="whitespace-pre-wrap break-words">
                      {note || t("donutKita.noNote")}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() => {
                          setDraft(profile.note ?? "");
                          setEditingNote(profile.id);
                        }}
                      >
                        {note
                          ? t("donutKita.editNote")
                          : t("donutKita.addNote")}
                      </Button>
                      {!full && (
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() => setOpenNote(null)}
                        >
                          {t("donutKita.closeNote")}
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="mt-3 w-full cursor-pointer rounded-lg border border-dashed border-border bg-foreground/5 p-2 text-left text-xs"
                    onClick={() => setOpenNote(profile.id)}
                  >
                    <span className="block truncate">
                      {note ? note.split("\n")[0] : t("donutKita.noNote")}
                    </span>
                    <span className="text-muted-foreground">
                      {note ? t("donutKita.viewNote") : t("donutKita.addNote")}
                    </span>
                  </button>
                )}

                {statuses.length > 0 && (
                  <select
                    aria-label={t("donutKita.status")}
                    className="mt-3 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                    value={profile.status_id ?? ""}
                    onChange={(event) =>
                      void setStatus(profile, event.target.value)
                    }
                  >
                    <option value="">{t("donutKita.noStatus")}</option>
                    {statuses.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}

                <div className="mt-3 flex gap-2">
                  {running ? (
                    <Button
                      className="flex-1"
                      variant="destructive"
                      onClick={() => onKillProfile(profile)}
                    >
                      {t("donutKita.stop")}
                    </Button>
                  ) : (
                    <Button
                      className="flex-1"
                      onClick={() => onLaunchProfile(profile)}
                    >
                      {t("donutKita.launch")}
                    </Button>
                  )}
                  <Button
                    variant="soft"
                    onClick={() => fileInputs.current.get(profile.id)?.click()}
                  >
                    {t("donutKita.photo")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
