-- Seed catalog data into D1 for templates, backgrounds, borders, stickers
-- Run after migrations with: wrangler d1 migrations apply DB --local (or --remote)

-- Templates (10 sample entries from frontend catalog)
INSERT INTO templates (id, slug, name, description, category, supported_layouts, spec_key, preview_key, is_active, sort_order, created_at, updated_at) VALUES
('temp_1', 'template-1', 'Template Klasik', 'Template klasik dengan kerangka sederhana', 'klasik', 'all', 'template_1', 'preview_1', 1, 1, 1737000000, 1737000000),
('temp_2', 'template-2', 'Template 4-Cut', 'Empat strip foto dalam layout grid', 'klasik', 'all', 'template_2', 'preview_2', 1, 2, 1737000001, 1737000001),
('temp_3', 'template-3', 'Template Strip', 'Strip foto berurutan', 'klasik', 'all', 'template_3', 'preview_3', 1, 3, 1737000002, 1737000002),
('temp_4', 'template-4', 'Template Hati', 'Template dengan motif hati di bagian bawah', 'klasik', 'all', 'template_4', 'preview_4', 1, 4, 1737000003, 1737000003),
('temp_5', 'template-5', 'Template Cerita', 'Template story-telling foto', 'klasik', 'all', 'template_5', 'preview_5', 1, 5, 1737000004, 1737000004);

-- Backgrounds (10 sample entries from frontend catalog)
INSERT INTO backgrounds (id, slug, name, category, type, value, r2_key, preview_key, owner_user_id, is_active, sort_order, created_at, updated_at) VALUES
('bg_1', 'original', 'Krem kertas', 'netral', 'color', '#fff8f0', NULL, NULL, NULL, 1, 1, 1737000000, 1737000000),
('bg_2', 'putih', 'Putih bersih', 'netral', 'color', '#ffffff', NULL, NULL, NULL, 1, 2, 1737000001, 1737000001),
('bg_3', 'pasir', 'Pasir hangat', 'hangat', 'color', '#f3e8da', NULL, NULL, NULL, 1, 3, 1737000002, 1737000002),
('bg_4', 'abu', 'Abu lembut', 'netral', 'color', '#eef0f4', NULL, NULL, NULL, 1, 4, 1737000003, 1737000003),
('bg_5', 'hitam', 'Malam tinta', 'gelap', 'color', '#1f1b2d', NULL, NULL, NULL, 1, 5, 1737000004, 1737000004);

-- Borders (10 sample entries from frontend catalog)
INSERT INTO borders (id, slug, name, description, r2_key, preview_key, owner_user_id, is_active, sort_order, created_at, updated_at) VALUES
('br_1', 'ink-frame', 'Bingkai tinta', 'Garis tegas di tepi', NULL, NULL, NULL, 1, 1, 1737000000, 1737000000),
('br_2', 'double-line', 'Garis ganda', 'Dua garis tipis', NULL, NULL, NULL, 1, 2, 1737000001, 1737000001),
('br_3', 'stitch', 'Jahitan', 'Garis putus-putus', NULL, NULL, NULL, 1, 3, 1737000002, 1737000002),
('br_4', 'film', 'Strip film', 'Lubang sprocket', NULL, NULL, NULL, 1, 4, 1737000003, 1737000003),
('br_5', 'tape', 'Pita sudut', 'Selotip di empat sudut', NULL, NULL, NULL, 1, 5, 1737000004, 1737000004);

-- Stickers (10 sample entries from frontend catalog)
INSERT INTO stickers (id, slug, name, category, r2_key, width, height, is_active, sort_order, created_at, updated_at) VALUES
('st_1', 'heart', 'Hati', 'bentuk', NULL, 100, 100, 1, 1, 1737000000, 1737000000),
('st_2', 'smile', 'Senyum', 'wajah', NULL, 100, 100, 1, 2, 1737000001, 1737000001),
('st_3', 'shades', 'Kacamata', 'bentuk', NULL, 100, 100, 1, 3, 1737000002, 1737000002),
('st_4', 'crown', 'Mahkota', 'bentuk', NULL, 100, 100, 1, 4, 1737000003, 1737000003),
('st_5', 'flower', 'Bunga', 'bentuk', NULL, 100, 100, 1, 5, 1737000004, 1737000004);

-- Tambahan: Layouts dan koleksi lain bisa ditambahkan seiring perkembangan fitur.
-- Pastikan user_id merujuk pada users tabel yang sudah ada, atau gunakan NULL jika tidak wajib.