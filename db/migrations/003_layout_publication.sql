ALTER TABLE page_layouts ADD COLUMN published_json jsonb;
ALTER TABLE page_layouts ALTER COLUMN content_json DROP NOT NULL;
