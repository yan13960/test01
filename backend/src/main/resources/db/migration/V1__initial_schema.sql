CREATE TABLE users (
  id varchar(36) PRIMARY KEY,
  username varchar(80) NOT NULL UNIQUE,
  name varchar(80) NOT NULL,
  password_hash varchar(100) NOT NULL,
  role varchar(20) NOT NULL CHECK (role IN ('admin','manager','member','delivery','quality')),
  organization varchar(120) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL,
  CONSTRAINT user_org_name_unique UNIQUE (organization, name)
);

CREATE TABLE sessions (
  token_hash char(64) PRIMARY KEY,
  user_id varchar(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);

CREATE TABLE work_items (
  id varchar(36) PRIMARY KEY,
  kind varchar(30) NOT NULL,
  organization varchar(120) NOT NULL,
  data jsonb NOT NULL,
  version bigint NOT NULL DEFAULT 0,
  created_by varchar(36) NOT NULL REFERENCES users(id),
  updated_by varchar(36) NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX work_items_org_kind_updated ON work_items(organization, kind, updated_at DESC);
CREATE INDEX work_items_owner ON work_items(organization, (data->>'owner'));

CREATE TABLE audit_events (
  id varchar(36) PRIMARY KEY,
  organization varchar(120) NOT NULL,
  actor_id varchar(36) NOT NULL,
  actor_name varchar(80) NOT NULL,
  action varchar(80) NOT NULL,
  entity_kind varchar(30),
  entity_id varchar(80),
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL
);
CREATE INDEX audit_org_time ON audit_events(organization, created_at DESC);

CREATE TABLE notifications (
  id varchar(36) PRIMARY KEY,
  organization varchar(120) NOT NULL,
  user_id varchar(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title varchar(160) NOT NULL,
  body varchar(2000) NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL
);
CREATE INDEX notification_user_time ON notifications(user_id, created_at DESC);

CREATE TABLE org_settings (
  organization varchar(120) NOT NULL,
  setting_key varchar(60) NOT NULL,
  setting_value jsonb NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (organization, setting_key)
);

CREATE TABLE reminder_marks (
  entity_id varchar(36) NOT NULL,
  user_id varchar(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind varchar(30) NOT NULL,
  reminded_at timestamptz NOT NULL,
  PRIMARY KEY (entity_id, user_id, kind)
);
