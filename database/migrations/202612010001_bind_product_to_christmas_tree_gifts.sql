ALTER TABLE christmas_tree_gifts
    ADD COLUMN product_code VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NULL AFTER tree_id,
    ADD KEY idx_christmas_tree_gifts_product (product_code),
    ADD CONSTRAINT chk_christmas_tree_gifts_product
        CHECK (product_code IS NULL OR product_code IN ('special', 'personalized', 'magic'));
