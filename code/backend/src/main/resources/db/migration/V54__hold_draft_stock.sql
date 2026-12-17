-- Owner 17/12/2026: a draft takes its website books out of the sellable stock at once. Drafts that already exist take
-- theirs here, oldest order first. A book in the trash or without enough copies left stays short on the draft.
DO $$
DECLARE
 wanted RECORD; variant RECORD; book RECORD; current_stock BIGINT; remaining BIGINT; taken BIGINT;
BEGIN
 FOR wanted IN
  SELECT i.order_id, i.book_copy_id, sum(i.quantity)::bigint quantity, min(i.created_by) actor_id
  FROM order_items i JOIN orders o ON o.id=i.order_id
  WHERE o.status='DRAFT' AND o.deleted_at IS NULL AND i.book_copy_id IS NOT NULL
   AND NOT EXISTS(SELECT 1 FROM order_reservation r WHERE r.order_id=i.order_id AND r.book_copy_id=i.book_copy_id AND r.state='ACTIVE')
  GROUP BY i.order_id, i.book_copy_id, o.created_at
  ORDER BY o.created_at, i.order_id, i.book_copy_id
 LOOP
  SELECT version, availability, deleted_at INTO book FROM book_copy WHERE id=wanted.book_copy_id FOR UPDATE;
  SELECT coalesce(sum(stock),0) INTO current_stock FROM book_variant WHERE book_copy_id=wanted.book_copy_id;
  CONTINUE WHEN book.deleted_at IS NOT NULL OR current_stock<wanted.quantity;
  -- Same order as BookVariantStore.pooledRows: the last variant gives first.
  remaining:=wanted.quantity;
  FOR variant IN SELECT id, stock FROM book_variant WHERE book_copy_id=wanted.book_copy_id ORDER BY sort_order DESC LOOP
   EXIT WHEN remaining=0;
   taken:=least(remaining,variant.stock);
   UPDATE book_variant SET stock=stock-taken WHERE id=variant.id;
   remaining:=remaining-taken;
  END LOOP;
  UPDATE book_copy SET availability=CASE WHEN current_stock>wanted.quantity THEN 'AVAILABLE' ELSE 'SOLD' END,
   version=version+1, updated_at=current_timestamp WHERE id=wanted.book_copy_id;
  UPDATE listing SET updated_at=current_timestamp WHERE book_copy_id=wanted.book_copy_id;
  INSERT INTO order_reservation(order_id,book_copy_id,quantity,state) VALUES(wanted.order_id,wanted.book_copy_id,wanted.quantity,'ACTIVE')
   ON CONFLICT(order_id,book_copy_id) DO UPDATE SET quantity=excluded.quantity,state='ACTIVE',updated_at=current_timestamp;
  INSERT INTO audit_event(actor_id,target_type,target_id,action,before_data,after_data,aggregate_version)
   VALUES(wanted.actor_id,'BOOK',wanted.book_copy_id,'ORDER_STOCK',
    jsonb_build_object('totalStock',current_stock,'availability',book.availability),
    jsonb_build_object('totalStock',current_stock-wanted.quantity,'availability',CASE WHEN current_stock>wanted.quantity THEN 'AVAILABLE' ELSE 'SOLD' END),
    book.version+1);
 END LOOP;
END $$;
