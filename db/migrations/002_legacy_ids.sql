CREATE TABLE legacy_registry_ids (
  kind text NOT NULL CHECK (kind IN ('school','club')),
  legacy_id text NOT NULL,
  entity_id uuid NOT NULL,
  PRIMARY KEY (kind, legacy_id),
  UNIQUE (kind, entity_id)
);
