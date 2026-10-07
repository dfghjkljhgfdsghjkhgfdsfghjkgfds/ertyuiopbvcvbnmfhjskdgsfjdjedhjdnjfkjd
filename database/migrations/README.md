# Migrations

Migration files are at `src/lib/db/migrations/`. They are immutable — never edit committed migrations.

Commands:

- Generate: `bun run db:generate`
- Apply: `bun run db:migrate`
