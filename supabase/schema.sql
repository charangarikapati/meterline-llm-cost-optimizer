-- Meterline storage. Run once in the Supabase SQL editor.
-- Two tables hold product data, one holds the audit rows the spend cap counts.

create table if not exists reports (
  id text primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists leads (
  id bigserial primary key,
  email text not null,
  company text,
  role text,
  spend_band text,
  report_id text references reports(id),
  ip text,
  created_at timestamptz not null default now()
);

create index if not exists leads_ip_created_idx on leads (ip, created_at desc);

-- One row per model call. The daily cap sums cost_usd over the current UTC day,
-- and the per-IP limit counts rows for that IP in the last hour.
create table if not exists llm_calls (
  id bigserial primary key,
  ip text,
  prompt_tokens int,
  output_tokens int,
  cost_usd numeric(10, 6) not null default 0,
  ok boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists llm_calls_created_idx on llm_calls (created_at desc);
create index if not exists llm_calls_ip_created_idx on llm_calls (ip, created_at desc);

-- Row level security stays on and no policies are added: every read and write
-- goes through the server with the service key, so the anon key can see nothing.
alter table reports enable row level security;
alter table leads enable row level security;
alter table llm_calls enable row level security;
