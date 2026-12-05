-- Persistent conversation memory for the PhoneCheck AI agent
create table if not exists public.agent_messages (
  id          text primary key,
  session_id  text not null,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null,
  device_id   text,
  created_at  timestamptz not null default now()
);

create index if not exists agent_messages_session_created_idx
  on public.agent_messages (session_id, created_at);

-- RLS on with no policies: only the server-side secret/service_role key can read or write
alter table public.agent_messages enable row level security;
