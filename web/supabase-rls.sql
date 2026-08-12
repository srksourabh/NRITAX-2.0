-- NRITAX 2.0 — RLS hardening (Phase 1)
-- Run in Supabase SQL Editor AFTER exposing any anon/authenticated client keys.
--
-- Today the app uses SUPABASE_SERVICE_ROLE_KEY only (bypasses RLS).
-- Enabling RLS with no policies blocks PostgREST roles `anon` / `authenticated`
-- from reading tenant tables if a publishable key is ever misused.
--
-- Phase 2 (later): map Auth.js user id into a Supabase JWT claim and add
-- policies like: using ("userId" = auth.jwt() ->> 'sub')

alter table taxpayer enable row level security;
alter table filing enable row level security;
alter table filing_event enable row level security;
alter table return_snapshot enable row level security;
alter table entitlement enable row level security;
alter table cas_inbox_token enable row level security;
alter table ca_booking enable row level security;
alter table consent enable row level security;
alter table audit_log enable row level security;
alter table evidence enable row level security;
alter table tax_import enable row level security;
alter table mismatch enable row level security;
alter table gain_lot enable row level security;

-- Auth.js adapter tables: also lock down against anon direct access
alter table "user" enable row level security;
alter table account enable row level security;
alter table session enable row level security;
alter table "verificationToken" enable row level security;

-- Optional public read for CA slots (no PII). Uncomment if the client reads slots
-- with the anon key; otherwise leave locked and serve via service role only.
-- alter table ca_slot enable row level security;
-- create policy ca_slot_public_read on ca_slot for select to anon, authenticated using (true);
