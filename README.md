# Azorean Portugues

Portuguese flashcard app for language learning. Pulls vocabulary from a markdown learning log and presents them as flip cards with spaced-review tracking.

## Stack

- Next.js 15 + TypeScript
- Supabase (database + real-time)
- Tailwind CSS 4
- Deployed on Vercel

## Setup

```bash
npm install
cp .env.local.example .env.local  # fill in Supabase keys
```

## Database

Run the SQL in `scripts/create-tables.sql` against your Supabase project.

## Seed vocabulary

```bash
npm run seed
```

This parses `~/.openclaw/workspace/memory/portuguese-learning.md` and upserts all vocabulary entries.

## Sync new words

```bash
npm run sync
```

Same as seed but shows what's new vs updated. Safe to run repeatedly.

## Development

```bash
npm run dev
```

## Deploy

```bash
npx vercel --prod
```
