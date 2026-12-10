-- V51 (owner 10/12/2026): book checks live on the server, and every order is a keep order.
ALTER TABLE order_items ADD COLUMN checked_at TIMESTAMPTZ;
ALTER TABLE order_items ADD COLUMN checked_by BIGINT REFERENCES admin_user(id);
-- Until now the page only let fully checked orders into packing, so packed and completed ones count as checked.
UPDATE order_items i SET checked_at = CURRENT_TIMESTAMP
  FROM orders o WHERE o.id = i.order_id AND o.status IN ('READY_TO_SHIP', 'COMPLETED');
UPDATE orders SET fulfillment_type = 'KEEP' WHERE fulfillment_type <> 'KEEP';
ALTER TABLE orders ALTER COLUMN fulfillment_type SET DEFAULT 'KEEP';
