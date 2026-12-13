import { createClient } from "@/lib/supabase/client";

export type ConvType = "private" | "group" | "channel";

export interface Profile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  status_message: string | null;
}

export interface ChatRow {
  id: string;
  type: ConvType;
  title: string;
  avatar: string | null;
  other: Profile | null;
  last: any | null;
  unread: number;
  muted: boolean;
}

export const ROLE_LABEL: Record<string, string> = {
  owner: "Pemilik",
  admin: "Admin",
  member: "Anggota",
};

const PROFILE_FIELDS = "id, username, display_name, avatar_url, bio, status_message";

export async function getMyId(): Promise<string | null> {
  const { data } = await createClient().auth.getUser();
  return data.user?.id ?? null;
}

export function displayName(p?: { display_name?: string | null; username?: string | null } | null): string {
  return p?.display_name || p?.username || "Pengguna";
}

export function initialOf(name: string): string {
  return (name || "?").trim().charAt(0).toUpperCase() || "?";
}

export function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return "Hari ini";
  if (d.toDateString() === yesterday.toDateString()) return "Kemarin";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

export function fmtSize(bytes?: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export async function signedUrl(bucket: string, path?: string | null): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const { data } = await createClient().storage.from(bucket).createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export function publicUrl(bucket: string, path: string): string {
  return createClient().storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function uploadFile(bucket: string, folder: string, file: Blob, name: string): Promise<string> {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "file";
  const path = `${folder}/${crypto.randomUUID()}-${safe}`;
  const { error } = await createClient().storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
  });
  if (error) throw error;
  return path;
}

export async function findUserByUsername(username: string): Promise<Profile | null> {
  const clean = username.trim().replace(/^@/, "").toLowerCase();
  if (!clean) return null;
  const { data } = await createClient()
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("username", clean)
    .maybeSingle();
  return (data as Profile) ?? null;
}

export async function startPrivateChat(otherId: string): Promise<string> {
  const sb = createClient();
  const me = await getMyId();
  if (!me) throw new Error("Belum masuk");

  // Pakai chat pribadi yang sudah ada jika ada
  const { data: mine } = await sb
    .from("conversation_members")
    .select("conversation_id, conversations!inner(type)")
    .eq("user_id", me);
  const privIds = (mine ?? [])
    .filter((r: any) => r.conversations?.type === "private")
    .map((r: any) => r.conversation_id as string);
  if (privIds.length) {
    const { data: theirs } = await sb
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", otherId)
      .in("conversation_id", privIds);
    if (theirs?.length) return theirs[0].conversation_id as string;
  }

  const { data: conv, error } = await sb
    .from("conversations")
    .insert({ type: "private", created_by: me })
    .select("id")
    .single();
  if (error) throw error;
  const { error: e1 } = await sb.from("conversation_members").insert({ conversation_id: conv.id, user_id: me, role: "owner" });
  if (e1) throw e1;
  const { error: e2 } = await sb.from("conversation_members").insert({ conversation_id: conv.id, user_id: otherId, role: "member" });
  if (e2) throw e2;
  return conv.id as string;
}

export async function createConversation(opts: {
  type: "group" | "channel";
  name: string;
  description?: string;
  avatar?: File | null;
  memberIds?: string[];
}): Promise<string> {
  const sb = createClient();
  const me = await getMyId();
  if (!me) throw new Error("Belum masuk");

  let avatar_url: string | null = null;
  if (opts.avatar) {
    const path = await uploadFile("avatars", `conv/${me}`, opts.avatar, opts.avatar.name);
    avatar_url = publicUrl("avatars", path);
  }

  const { data: conv, error } = await sb
    .from("conversations")
    .insert({
      type: opts.type,
      name: opts.name.trim(),
      description: opts.description?.trim() || null,
      avatar_url,
      created_by: me,
    })
    .select("id")
    .single();
  if (error) throw error;

  const { error: e1 } = await sb.from("conversation_members").insert({ conversation_id: conv.id, user_id: me, role: "owner" });
  if (e1) throw e1;

  await addMembers(conv.id, opts.memberIds ?? []);
  return conv.id as string;
}

export async function addMembers(convId: string, userIds: string[]) {
  const me = await getMyId();
  const others = Array.from(new Set(userIds)).filter((id) => id !== me);
  if (!others.length) return;
  const { error } = await createClient()
    .from("conversation_members")
    .upsert(
      others.map((id) => ({ conversation_id: convId, user_id: id, role: "member" })),
      { onConflict: "conversation_id,user_id", ignoreDuplicates: true }
    );
  if (error) throw error;
}

export async function sendMessage(
  convId: string,
  payload: {
    type: string;
    content?: string | null;
    file_url?: string | null;
    file_name?: string | null;
    file_size?: number | null;
    duration?: number | null;
    reply_to?: string | null;
    forwarded?: boolean;
  }
) {
  const me = await getMyId();
  if (!me) throw new Error("Belum masuk");
  const { data, error } = await createClient()
    .from("messages")
    .insert({ conversation_id: convId, sender_id: me, ...payload })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function setMuted(convId: string, value: boolean) {
  const me = await getMyId();
  if (!me) return;
  await createClient()
    .from("conversation_members")
    .update({ muted: value })
    .eq("conversation_id", convId)
    .eq("user_id", me);
}

export async function markRead(convId: string) {
  const me = await getMyId();
  if (!me) return;
  await createClient()
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", convId)
    .eq("user_id", me);
}

export async function logCall(otherId: string, type: "voice" | "video") {
  const me = await getMyId();
  if (!me) return;
  await createClient().from("calls").insert({
    caller_id: me,
    receiver_id: otherId,
    type,
    status: "dialed",
    duration: 0,
  });
}

export async function loadConversation(convId: string): Promise<any | null> {
  const { data } = await createClient().from("conversations").select("*").eq("id", convId).maybeSingle();
  return data ?? null;
}

export async function loadMembers(
  convId: string
): Promise<{ user_id: string; role: string; profile: Profile }[]> {
  const { data } = await createClient()
    .from("conversation_members")
    .select(`user_id, role, profiles(${PROFILE_FIELDS})`)
    .eq("conversation_id", convId);
  const rank: Record<string, number> = { owner: 0, admin: 1, member: 2 };
  return ((data ?? []) as any[])
    .filter((r) => r.profiles)
    .map((r) => ({ user_id: r.user_id, role: r.role, profile: r.profiles as Profile }))
    .sort((a, b) => (rank[a.role] ?? 9) - (rank[b.role] ?? 9));
}

export async function loadChatRows(): Promise<ChatRow[]> {
  const sb = createClient();
  const me = await getMyId();
  if (!me) return [];

  const { data: mem } = await sb
    .from("conversation_members")
    .select("conversation_id, muted, last_read_at, conversations(id, type, name, avatar_url)")
    .eq("user_id", me);
  const list = ((mem ?? []) as any[]).filter((m) => m.conversations);
  if (!list.length) return [];

  const ids = list.map((m) => m.conversation_id as string);
  const privIds = list.filter((m) => m.conversations.type === "private").map((m) => m.conversation_id as string);

  const others: Record<string, Profile> = {};
  if (privIds.length) {
    const { data: om } = await sb
      .from("conversation_members")
      .select(`conversation_id, profiles(${PROFILE_FIELDS})`)
      .in("conversation_id", privIds)
      .neq("user_id", me);
    ((om ?? []) as any[]).forEach((r) => {
      if (r.profiles) others[r.conversation_id] = r.profiles as Profile;
    });
  }

  const { data: msgs } = await sb
    .from("messages")
    .select("id, conversation_id, sender_id, type, content, created_at, deleted_for_everyone, file_name")
    .in("conversation_id", ids)
    .order("created_at", { ascending: false })
    .limit(500);
  const all = (msgs ?? []) as any[];

  const lastBy: Record<string, any> = {};
  all.forEach((m) => {
    if (!lastBy[m.conversation_id]) lastBy[m.conversation_id] = m;
  });

  const rows: ChatRow[] = list.map((m) => {
    const c = m.conversations;
    const other = others[m.conversation_id] ?? null;
    const unread = all.filter(
      (x) =>
        x.conversation_id === m.conversation_id &&
        x.sender_id !== me &&
        (!m.last_read_at || x.created_at > m.last_read_at)
    ).length;
    return {
      id: m.conversation_id,
      type: c.type,
      title: c.type === "private" ? displayName(other) : c.name || "Tanpa nama",
      avatar: c.type === "private" ? other?.avatar_url ?? null : c.avatar_url ?? null,
      other,
      last: lastBy[m.conversation_id] ?? null,
      unread,
      muted: !!m.muted,
    };
  });
  rows.sort((a, b) => (b.last?.created_at ?? "").localeCompare(a.last?.created_at ?? ""));
  return rows;
}
