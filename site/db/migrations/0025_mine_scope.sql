-- A scope for an access token to read the member's own portal records through /api/mcp, starting
-- with what waits for them (site/lib/scopes.ts). A token made before it never holds it, so no
-- existing token reads more than it did. The check only widens: code that predates it writes none.
alter table asylon.access_tokens
  drop constraint if exists access_tokens_scopes_check,
  add constraint access_tokens_scopes_check
    check (cardinality(scopes) >= 1
           and scopes <@ array['read', 'mine', 'propose', 'steward', 'admin']::text[]);
