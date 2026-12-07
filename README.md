# DBMS-Project
# Tripster — Friends' Trip Planner & Management System (DBMS Project)

A fully normalized relational database system (SQLite 3) with triggers, views, indexes, transactional DML workflows, automated integrity tests, and a zero-dependency web explorer for planning group trips and splitting expenses.

## Project Structure

- [`sql/01_schema.sql`](sql/01_schema.sql) — 12 normalized tables, foreign keys, `CHECK` constraints, 11 indexes, 10 triggers, and 5 analytical views.
- [`sql/02_seed_data.sql`](sql/02_seed_data.sql) — Realistic seed dataset (8 friends, 8 destinations, 4 multi-destination trips, bookings, shared expenses, splits, payments, and reviews).
- [`sql/03_queries.sql`](sql/03_queries.sql) — 18 analytical & operational SQL queries covering multi-table `JOIN`s, `GROUP BY`/`HAVING`, CTEs, subqueries, window functions, and views.
- [`sql/04_transactions_demo.sql`](sql/04_transactions_demo.sql) — Atomic `BEGIN TRANSACTION` DML workflows (invite acceptance, linked expense+split creation, payment confirmation, cleanup).
- [`scripts/init_db.py`](scripts/init_db.py) — Rebuilds `tripster.db` cleanly from SQL scripts.
- [`tests/test_db.py`](tests/test_db.py) — Automated unit test suite verifying schema objects, zero-sum balance invariants, query execution, and 11 negative constraint/trigger rejection cases.
- [`server.py`](server.py) & [`web/`](web/) — Zero-dependency Python HTTP + REST API server and interactive UI (including a live read-only SQL Console).
- [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) — ER diagram, data dictionary, 1NF–BCNF normalization proof, and trigger/view architecture.

## Quick Start

### 1. Initialize Database & Run Verification Tests
```bash
python3 scripts/init_db.py
python3 tests/test_db.py
```

### 2. Inspect Queries via `sqlite3` CLI
```bash
sqlite3 -header -column tripster.db < sql/03_queries.sql
```

### 3. Launch Interactive Web UI & SQL Console
```bash
python3 server.py 8765
```
Then open `http://127.0.0.1:8765` in your browser.
