-- Initial pricing hypotheses from the PRD. Prices are edited later in /admin/plans.
INSERT INTO "plans" ("id", "code", "name_en", "name_am", "price_santim", "currency", "features", "active", "sort") VALUES
  ('019ac000-0000-7000-8000-000000000001', 'essential',   'Essential',   'መሠረታዊ', 149900, 'ETB', '{"premiumTemplates": false, "personalLinks": false, "cards": false, "print": false}', 1, 1),
  ('019ac000-0000-7000-8000-000000000002', 'celebration', 'Celebration', 'ክብረ በዓል', 299900, 'ETB', '{"premiumTemplates": true, "personalLinks": true, "cards": true, "print": true}', 1, 2),
  ('019ac000-0000-7000-8000-000000000003', 'royal',       'Royal',       'ንጉሣዊ',  599900, 'ETB', '{"premiumTemplates": true, "personalLinks": true, "cards": true, "print": true}', 1, 3)
ON CONFLICT ("code") DO NOTHING;
