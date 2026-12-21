create table if not exists users (
  id text primary key,
  email text not null unique,
  display_name text not null,
  password_hash text not null,
  is_owner boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists users_one_owner
  on users (is_owner)
  where is_owner = true;

create table if not exists sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_id_idx on sessions (user_id);
create index if not exists sessions_expires_at_idx on sessions (expires_at);

create table if not exists workspaces (
  id text primary key,
  user_id text not null unique references users(id) on delete cascade,
  agency_name text not null default 'Jarvis Agency',
  theme text not null default 'quantum-cyan',
  risk_size_usd numeric not null default 50,
  stop_loss_pct numeric not null default 25,
  take_profit_pct numeric not null default 75,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists wallets (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  chain text not null,
  address text not null,
  label text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, chain, address)
);

create index if not exists wallets_workspace_id_idx on wallets (workspace_id);

create table if not exists watchlist (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  symbol text not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, symbol)
);

create index if not exists watchlist_workspace_id_idx on watchlist (workspace_id);

create table if not exists engine_state (
  workspace_id text not null references workspaces(id) on delete cascade,
  engine_key text not null,
  armed boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, engine_key)
);

create table if not exists activity (
  id text primary key,
  workspace_id text not null references workspaces(id) on delete cascade,
  kind text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

create index if not exists activity_workspace_id_idx on activity (workspace_id, created_at desc);
