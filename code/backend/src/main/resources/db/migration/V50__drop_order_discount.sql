-- V50: the order-level discount was never used on the web (owner, 09/12/2026); prices are set per book line.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM orders WHERE discount_amount <> 0) THEN
    RAISE EXCEPTION 'V50: orders.discount_amount <> 0 exists; fix those orders before dropping the column';
  END IF;
END $$;
ALTER TABLE orders DROP COLUMN discount_amount;
