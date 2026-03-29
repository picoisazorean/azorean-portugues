create table if not exists portuguese_vocab (
  id uuid primary key default gen_random_uuid(),
  word text not null,
  meaning text not null,
  category text not null, -- 'vocab', 'grammar', 'slang', 'song'
  example text,
  source_song text,
  date_learned date,
  created_at timestamptz default now()
);

create unique index if not exists idx_portuguese_vocab_word on portuguese_vocab(word);

create table if not exists portuguese_card_state (
  id uuid primary key default gen_random_uuid(),
  card_id uuid references portuguese_vocab(id),
  status text default 'new', -- 'new', 'review', 'known'
  last_reviewed timestamptz,
  updated_at timestamptz default now()
);
