# DB: Team board (example)

> Data orientation. An example that ships with plan-view.

**Status:** 🟡 Draft from discovery: core tables; columns are settled per milestone · **Schema version:** none yet · **Last updated:** 2026-12-11

## Where exact structure lives

Nothing generated yet. After M01: `supabase/migrations/` and the generated types in `src/types/database.ts`.

## 1. Tables and columns

### Core tables

```mermaid
erDiagram
  profiles ||--o{ board_members : "joins boards as"
  boards ||--o{ board_members : "has"
  boards ||--o{ columns : "is split into"
  columns ||--o{ cards : "holds"
  boards ||--o{ invites : "sends"
  boards ||--o{ activity : "keeps a history in"
  profiles ||--o{ activity : "makes"

  profiles {
    uuid id PK
    text display_name
    text email
  }
  boards {
    uuid id PK
    text name
    uuid created_by FK
  }
  board_members {
    uuid board_id FK
    uuid profile_id FK
    text role
  }
  columns {
    uuid id PK
    uuid board_id FK
    text name
    int position
  }
  cards {
    uuid id PK
    uuid column_id FK
    text title
    int position
    boolean archived
  }
  invites {
    uuid id PK
    uuid board_id FK
    text email
    text status
  }
  activity {
    uuid id PK
    uuid board_id FK
    uuid profile_id FK
    text action
    timestamptz at
  }
```

| Table | What a row is | Owner / access |
|-------|---------------|----------------|
| profiles | A person who signed in | Themselves; board members see the name |
| boards | A shared board | Its members |
| board_members | A person's membership of a board, with a role | Board owners manage it |
| columns | A column on a board ("To do", "Done") | Board members |
| cards | A piece of work on a board | Board members |
| invites | An emailed invitation to a board | Board owners |
| activity | One change on a board: who, what, when | Board members read; only the app writes |

### Rules the generated files cannot tell you

- Only members of a board can see anything on it (row-level security on every table).
- Activity is written by the app, never edited or deleted.

## Open questions

- How long is the activity history kept?
