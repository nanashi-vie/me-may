-- The owner records the lot of website books too; the category stays for outside books only.
ALTER TABLE order_items DROP CONSTRAINT order_items_lot_manual_check;
