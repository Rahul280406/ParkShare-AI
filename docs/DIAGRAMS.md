# Diagrams

The images are made from the Mermaid files in `docs/diagrams`. To change one, edit its `.mmd` file and paste it into <https://mermaid.live>, or run `npx @mermaid-js/mermaid-cli -i file.mmd -o file.png`.

## Architecture

![Architecture](diagrams/architecture.png)

The browser never talks to the database. Each server request opens a database transaction as the signed-in user, so PostgreSQL's row level security applies even if the server code has a mistake.

## Entity relationship

![ER diagram](diagrams/er.png)

The brief asked for eight tables. Two were added: `parking_space_private` keeps the exact address apart from public data, and `parking_photos` allows several photos for one listing. All columns and constraints are in `supabase/migrations/0001_schema.sql`.

## Use cases

![Use cases](diagrams/use-case.png)

## Data flow, level 0

![Data flow level 0](diagrams/dfd-0.png)

## Data flow, level 1

![Data flow level 1](diagrams/dfd-1.png)

## Two drivers book the same time

![Booking sequence](diagrams/booking-sequence.png)
