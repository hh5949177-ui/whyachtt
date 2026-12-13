-- whyachat Database Schema
-- Jalankan di Supabase SQL Editor

create extension if not exists "uuid-ossp";

-- Roles (20+)
create table if not exists roles (
  id serial primary key,
  name text unique not null,
  display_name text not null,
  color text default '#25D366',
  icon text,
  priority int default 0,
  description text,
  badge_style text default 'default'
);

insert into roles (name, display_name, color, priority, description) values
('user', 'Pengguna', '#94a3b8', 0, 'Akun biasa'),
('verified', 'Terverifikasi', '#3b82f6', 10, 'Akun terverifikasi'),
('premium', 'Premium', '#f59e0b', 20, 'Pengguna premium'),
('moderator', 'Moderator', '#8b5cf6', 30, 'Moderator komunitas'),
('admin', 'Admin', '#ef4444', 50, 'Administrator'),
('superadmin', 'Super Admin', '#dc2626', 100, 'Super Administrator'),
('developer', 'Developer', '#06b6d4', 90, 'Developer platform'),
('official', 'Official', '#10b981', 40, 'Akun resmi'),
('vip', 'VIP', '#ec4899', 25, 'Anggota VIP'),
('streamer', 'Streamer', '#a855f7', 15, 'Content Creator'),
('partner', 'Partner', '#14b8a6', 35, 'Partner resmi'),
('support', 'Support', '#6366f1', 45, 'Tim Support'),
('banned', 'Banned', '#000000', -10, 'Akun dibanned'),
('suspended', 'Ditangguhkan', '#f97316', -5, 'Akun ditangguhkan'),
('beta', 'Beta Tester', '#84cc16', 5, 'Penguji beta'),
('contributor', 'Kontributor', '#22c55e', 12, 'Kontributor'),
('influencer', 'Influencer', '#e11d48', 18, 'Influencer'),
('staff', 'Staff', '#7c3aed', 55, 'Staff internal'),
('owner', 'Owner', '#b91c1c', 200, 'Pemilik platform'),
('bot', 'Bot', '#64748b', 1, 'Akun bot')
on conflict (name) do nothing;

-- Profiles
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  avatar_url text,
  bio text,
  status_message text,
  phone text,
  is_verified boolean default false,
  verification_type text,
  role_id int references roles(id) default 1,
  theme text default 'whatsapp-dark',
  warning_count int default 0,
  is_suspended boolean default false,
  suspended_until timestamptz,
  suspension_reason text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  last_seen timestamptz default now()
);

-- Auto create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name, username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    lower(regexp_replace(coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)), '[^a-zA-Z0-9]', '', 'g')),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Conversations
create table if not exists conversations (
  id uuid primary key default uuid_generate_v4(),
  type text check (type in ('private', 'group', 'channel')) not null,
  name text,
  description text,
  avatar_url text,
  is_verified boolean default false,
  is_suspended boolean default false,
  suspended_until timestamptz,
  suspension_reason text,
  created_by uuid references profiles(id),
  created_at timestamptz default now()
);

create table if not exists conversation_members (
  conversation_id uuid references conversations(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role text default 'member',
  joined_at timestamptz default now(),
  primary key (conversation_id, user_id)
);

create table if not exists messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid references conversations(id) on delete cascade,
  sender_id uuid references profiles(id),
  content text,
  type text default 'text',
  file_url text,
  file_name text,
  file_size bigint,
  reply_to uuid references messages(id),
  is_edited boolean default false,
  created_at timestamptz default now()
);

create table if not exists statuses (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id) on delete cascade,
  content text,
  media_url text,
  media_type text,
  expires_at timestamptz default (now() + interval '24 hours'),
  created_at timestamptz default now()
);

create table if not exists calls (
  id uuid primary key default uuid_generate_v4(),
  caller_id uuid references profiles(id),
  receiver_id uuid references profiles(id),
  type text check (type in ('voice', 'video')),
  status text,
  duration int,
  created_at timestamptz default now()
);

create table if not exists warnings (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id),
  issued_by uuid references profiles(id),
  reason text,
  is_fullscreen boolean default true,
  created_at timestamptz default now()
);

create table if not exists appeals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references profiles(id),
  type text,
  target_id uuid,
  reason text,
  status text default 'pending',
  admin_note text,
  created_at timestamptz default now()
);

-- Enable RLS
alter table profiles enable row level security;
alter table conversations enable row level security;
alter table conversation_members enable row level security;
alter table messages enable row level security;
alter table statuses enable row level security;
alter table calls enable row level security;
alter table warnings enable row level security;
alter table appeals enable row level security;

-- Basic RLS policies
create policy "Public profiles are viewable by everyone"
  on profiles for select using (true);

create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);

create policy "Users can insert own profile"
  on profiles for insert with check (auth.uid() = id);

-- Storage bucket for files (run in dashboard or via API)
-- create bucket "chat-files" with public = false, file size limit 100MB
