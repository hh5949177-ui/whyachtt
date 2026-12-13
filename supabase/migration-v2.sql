-- whyachat v2: chat lengkap, channel, status, panggilan
-- Jalankan di Supabase SQL Editor SETELAH schema.sql.

create extension if not exists "uuid-ossp";

-- Kolom tambahan
alter table conversation_members add column if not exists muted boolean default false;
alter table conversation_members add column if not exists last_read_at timestamptz default now();
alter table messages add column if not exists deleted_for_everyone boolean default false;
alter table messages add column if not exists duration int;
alter table messages add column if not exists forwarded boolean default false;

-- Tabel baru
create table if not exists message_hidden (
  message_id uuid references messages(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  primary key (message_id, user_id)
);
create table if not exists message_reactions (
  message_id uuid references messages(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz default now(),
  primary key (message_id, user_id)
);
create table if not exists starred_messages (
  message_id uuid references messages(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  primary key (message_id, user_id)
);
create table if not exists call_hidden (
  call_id uuid references calls(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  primary key (call_id, user_id)
);
create table if not exists reports (
  id uuid primary key default uuid_generate_v4(),
  reporter_id uuid references profiles(id) on delete cascade,
  message_id uuid references messages(id) on delete set null,
  profile_id uuid references profiles(id) on delete set null,
  conversation_id uuid references conversations(id) on delete set null,
  reason text,
  created_at timestamptz default now()
);

-- Fungsi bantu (security definer supaya kebijakan RLS tidak saling berulang)
create or replace function public.is_member(conv uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from conversation_members where conversation_id = conv and user_id = auth.uid());
$$;

create or replace function public.is_conv_admin(conv uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from conversation_members
    where conversation_id = conv and user_id = auth.uid() and role in ('owner', 'admin'));
$$;

-- Hanya admin/pemilik yang boleh mengubah peran anggota
create or replace function public.guard_member_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_conv_admin(new.conversation_id) then
    raise exception 'Tidak punya izin mengubah peran';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_member_role on conversation_members;
create trigger guard_member_role before update on conversation_members
  for each row execute function public.guard_member_role();

alter table message_hidden enable row level security;
alter table message_reactions enable row level security;
alter table starred_messages enable row level security;
alter table call_hidden enable row level security;
alter table reports enable row level security;

-- Kebijakan: conversations
drop policy if exists "conv select" on conversations;
create policy "conv select" on conversations for select using (is_member(id) or created_by = auth.uid());
drop policy if exists "conv insert" on conversations;
create policy "conv insert" on conversations for insert with check (created_by = auth.uid());
drop policy if exists "conv update" on conversations;
create policy "conv update" on conversations for update using (is_conv_admin(id));
drop policy if exists "conv delete" on conversations;
create policy "conv delete" on conversations for delete using (created_by = auth.uid());

-- Kebijakan: conversation_members
drop policy if exists "cm select" on conversation_members;
create policy "cm select" on conversation_members for select using (is_member(conversation_id));
drop policy if exists "cm insert" on conversation_members;
create policy "cm insert" on conversation_members for insert with check (
  (user_id = auth.uid() and exists (select 1 from conversations c where c.id = conversation_id and c.created_by = auth.uid()))
  or is_conv_admin(conversation_id)
);
drop policy if exists "cm update" on conversation_members;
create policy "cm update" on conversation_members for update using (user_id = auth.uid() or is_conv_admin(conversation_id));
drop policy if exists "cm delete" on conversation_members;
create policy "cm delete" on conversation_members for delete using (user_id = auth.uid() or is_conv_admin(conversation_id));

-- Kebijakan: messages
drop policy if exists "msg select" on messages;
create policy "msg select" on messages for select using (is_member(conversation_id));
drop policy if exists "msg insert" on messages;
create policy "msg insert" on messages for insert with check (sender_id = auth.uid() and is_member(conversation_id));
drop policy if exists "msg update" on messages;
create policy "msg update" on messages for update using (sender_id = auth.uid() or is_conv_admin(conversation_id));
drop policy if exists "msg delete" on messages;
create policy "msg delete" on messages for delete using (sender_id = auth.uid());

-- Kebijakan: pengaturan per pengguna
drop policy if exists "hidden own" on message_hidden;
create policy "hidden own" on message_hidden for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "star own" on starred_messages;
create policy "star own" on starred_messages for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "callhide own" on call_hidden;
create policy "callhide own" on call_hidden for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "react select" on message_reactions;
create policy "react select" on message_reactions for select using (
  exists (select 1 from messages m where m.id = message_id and is_member(m.conversation_id)));
drop policy if exists "react own" on message_reactions;
create policy "react own" on message_reactions for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "report insert" on reports;
create policy "report insert" on reports for insert with check (reporter_id = auth.uid());

-- Kebijakan: status (terlihat oleh orang yang berbagi grup/saluran)
drop policy if exists "status select" on statuses;
create policy "status select" on statuses for select using (
  user_id = auth.uid() or exists (
    select 1 from conversation_members a join conversation_members b on a.conversation_id = b.conversation_id
    where a.user_id = auth.uid() and b.user_id = statuses.user_id));
drop policy if exists "status insert" on statuses;
create policy "status insert" on statuses for insert with check (user_id = auth.uid());
drop policy if exists "status delete" on statuses;
create policy "status delete" on statuses for delete using (user_id = auth.uid());

-- Kebijakan: panggilan
drop policy if exists "call select" on calls;
create policy "call select" on calls for select using (caller_id = auth.uid() or receiver_id = auth.uid());
drop policy if exists "call insert" on calls;
create policy "call insert" on calls for insert with check (caller_id = auth.uid());

-- Storage: bucket chat-files (privat), statuses (privat), avatars (publik)
insert into storage.buckets (id, name, public) values ('chat-files', 'chat-files', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('statuses', 'statuses', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;

drop policy if exists "wa upload" on storage.objects;
create policy "wa upload" on storage.objects for insert to authenticated
  with check (bucket_id in ('chat-files', 'statuses', 'avatars'));
drop policy if exists "wa read" on storage.objects;
create policy "wa read" on storage.objects for select to authenticated
  using (bucket_id in ('chat-files', 'statuses', 'avatars'));
drop policy if exists "wa delete own" on storage.objects;
create policy "wa delete own" on storage.objects for delete to authenticated
  using (bucket_id in ('chat-files', 'statuses', 'avatars') and owner = auth.uid());

-- Realtime
do $$ begin alter publication supabase_realtime add table messages; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table message_reactions; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table conversation_members; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table conversations; exception when duplicate_object then null; end $$;
