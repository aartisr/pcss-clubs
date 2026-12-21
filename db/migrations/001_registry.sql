CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE schools (
  id uuid PRIMARY KEY, slug text NOT NULL UNIQUE, name text NOT NULL, short_name text NOT NULL,
  city text, address text, grades_served text, theme_color text NOT NULL,
  founded_year integer, status text NOT NULL DEFAULT 'draft', version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT schools_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT schools_name_check CHECK (length(trim(name)) > 0 AND length(trim(short_name)) > 0),
  CONSTRAINT schools_theme_check CHECK (theme_color IN ('navy','crimson','slate','gold')),
  CONSTRAINT schools_year_check CHECK (founded_year IS NULL OR founded_year BETWEEN 1 AND 9999),
  CONSTRAINT schools_status_check CHECK (status IN ('draft','published','archived'))
);
CREATE TABLE clubs (
  id uuid PRIMARY KEY, school_id uuid NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  slug text NOT NULL, name text NOT NULL, category text NOT NULL,
  short_description text, advisor_name text, advisor_email text, student_lead text,
  meeting_time text, room_number text, member_count integer NOT NULL DEFAULT 0,
  cover_image_url text, open_enrollment boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft', version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clubs_slug_check CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT clubs_name_check CHECK (length(trim(name)) > 0 AND length(trim(category)) > 0),
  CONSTRAINT clubs_member_count_check CHECK (member_count >= 0),
  CONSTRAINT clubs_status_check CHECK (status IN ('draft','published','archived')),
  CONSTRAINT clubs_school_slug_unique UNIQUE (school_id, slug)
);
CREATE INDEX clubs_school_status_name_id ON clubs (school_id, status, name, id);
CREATE INDEX clubs_status_name_id ON clubs (status, name, id);
CREATE TABLE club_meeting_days (
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE RESTRICT,
  day_number smallint NOT NULL CHECK (day_number BETWEEN 1 AND 6),
  PRIMARY KEY (club_id, day_number)
);
CREATE INDEX club_meeting_days_day_club ON club_meeting_days (day_number, club_id);
CREATE TABLE page_layouts (
  id uuid PRIMARY KEY, scope text NOT NULL, school_id uuid REFERENCES schools(id) ON DELETE RESTRICT,
  club_id uuid REFERENCES clubs(id) ON DELETE RESTRICT, content_json jsonb NOT NULL,
  schema_version integer NOT NULL DEFAULT 1, version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT page_scope_check CHECK (
    (scope IN ('home','credits') AND school_id IS NULL AND club_id IS NULL) OR
    (scope = 'campus' AND school_id IS NOT NULL AND club_id IS NULL) OR
    (scope = 'club' AND school_id IS NULL AND club_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX page_global_unique ON page_layouts (scope) WHERE scope IN ('home','credits');
CREATE UNIQUE INDEX page_school_unique ON page_layouts (school_id) WHERE scope = 'campus';
CREATE UNIQUE INDEX page_club_unique ON page_layouts (club_id) WHERE scope = 'club';
CREATE TABLE route_paths (
  path text PRIMARY KEY, school_id uuid REFERENCES schools(id) ON DELETE RESTRICT,
  club_id uuid REFERENCES clubs(id) ON DELETE RESTRICT, is_canonical boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT route_owner_check CHECK ((school_id IS NULL) <> (club_id IS NULL))
);
CREATE UNIQUE INDEX route_school_canonical ON route_paths (school_id) WHERE is_canonical AND school_id IS NOT NULL;
CREATE UNIQUE INDEX route_club_canonical ON route_paths (club_id) WHERE is_canonical AND club_id IS NOT NULL;
CREATE TABLE registry_state (id boolean PRIMARY KEY DEFAULT true CHECK (id), revision bigint NOT NULL DEFAULT 0);
INSERT INTO registry_state (id) VALUES (true);
CREATE TABLE registry_events (
  id uuid PRIMARY KEY, actor_subject text NOT NULL, action text NOT NULL, entity_type text NOT NULL,
  entity_id uuid, request_id text, occurred_at timestamptz NOT NULL DEFAULT now(), summary_json jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX registry_events_entity ON registry_events (entity_type, entity_id, occurred_at DESC);
CREATE TABLE idempotency_requests (
  actor_subject text NOT NULL, operation text NOT NULL, key text NOT NULL, request_hash text NOT NULL,
  response_json jsonb NOT NULL, expires_at timestamptz NOT NULL,
  PRIMARY KEY (actor_subject, operation, key)
);
