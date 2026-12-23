-- Seed catalog data into D1 for templates, backgrounds, borders, stickers
-- Idempoten (INSERT OR REPLACE) agar aman dijalankan ulang.
-- Apply with: wrangler d1 migrations apply DB --remote

-- Templates
INSERT OR REPLACE INTO templates (id, slug, name, description, category, supported_layouts, spec_key, preview_key, is_active, sort_order, created_at, updated_at) VALUES
('temp_1', 'template-1', 'Template Klasik', 'Template klasik dengan kerangka sederhana', 'klasik', '["single-1x1","single-3x4","strip-1x4","grid-2x2","grid-2x3"]', 'template_1', 'preview_1', 1, 1, 1737000000, 1737000000),
('temp_2', 'template-2', 'Template 4-Cut', 'Empat strip foto dalam layout grid', 'klasik', '["single-4x5","strip-1x4","grid-2x2","grid-2x3"]', 'template_2', 'preview_2', 1, 2, 1737000001, 1737000001),
('temp_3', 'template-3', 'Template Strip', 'Strip foto berurutan', 'klasik', '["strip-1x2","strip-1x3","strip-1x4","strip-1x5"]', 'template_3', 'preview_3', 1, 3, 1737000002, 1737000002),
('temp_4', 'template-4', 'Template Hati', 'Template dengan motif hati di bagian bawah', 'klasik', '["single-3x4","strip-1x3","grid-2x2"]', 'template_4', 'preview_4', 1, 4, 1737000003, 1737000003),
('temp_5', 'template-5', 'Template Cerita', 'Template story-telling foto', 'klasik', '["single-1x1","single-4x5","duo-2x1","grid-2x2"]', 'template_5', 'preview_5', 1, 5, 1737000004, 1737000004);

-- Backgrounds
INSERT OR REPLACE INTO backgrounds (id, slug, name, category, type, value, r2_key, preview_key, owner_user_id, is_active, sort_order, created_at) VALUES
('bg_1', 'original', 'Krem kertas', 'netral', 'color', '#fff8f0', NULL, NULL, NULL, 1, 1, 1737000000),
('bg_2', 'putih', 'Putih bersih', 'netral', 'color', '#ffffff', NULL, NULL, NULL, 1, 2, 1737000001),
('bg_3', 'pasir', 'Pasir hangat', 'hangat', 'color', '#f3e8da', NULL, NULL, NULL, 1, 3, 1737000002),
('bg_4', 'abu', 'Abu lembut', 'netral', 'color', '#eef0f4', NULL, NULL, NULL, 1, 4, 1737000003),
('bg_5', 'hitam', 'Malam tinta', 'gelap', 'color', '#1f1b2d', NULL, NULL, NULL, 1, 5, 1737000004);

-- Borders
INSERT OR REPLACE INTO borders (id, slug, name, category, style, config_json, preview_key, is_active, sort_order) VALUES
('br_1', 'ink-frame', 'Bingkai tinta', 'klasik', 'ink-frame', '{}', NULL, 1, 1),
('br_2', 'double-line', 'Garis ganda', 'klasik', 'double-line', '{}', NULL, 1, 2),
('br_3', 'stitch', 'Jahitan', 'klasik', 'stitch', '{}', NULL, 1, 3),
('br_4', 'film', 'Strip film', 'klasik', 'film', '{}', NULL, 1, 4),
('br_5', 'tape', 'Pita sudut', 'klasik', 'tape', '{}', NULL, 1, 5);

-- Stickers
INSERT OR REPLACE INTO stickers (id, slug, name, category, r2_key, width, height, is_active, sort_order) VALUES
('st_1', 'heart', 'Hati', 'bentuk', 'stickers/heart.png', 100, 100, 1, 1),
('st_2', 'smile', 'Senyum', 'wajah', 'stickers/smile.png', 100, 100, 1, 2),
('st_3', 'shades', 'Kacamata', 'bentuk', 'stickers/shades.png', 100, 100, 1, 3),
('st_4', 'crown', 'Mahkota', 'bentuk', 'stickers/crown.png', 100, 100, 1, 4),
('st_5', 'flower', 'Bunga', 'bentuk', 'stickers/flower.png', 100, 100, 1, 5);
