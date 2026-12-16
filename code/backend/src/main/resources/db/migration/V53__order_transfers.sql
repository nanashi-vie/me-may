-- V53 (owner 16/12/2026): splitting an order may move received money to the new order.
-- The two rows of one move share transfer_id; each names the other order by code only, without a
-- foreign key, so purging one of them from the trash is never blocked by the other.
ALTER TABLE order_payments DROP CONSTRAINT order_payments_transaction_type_check;
ALTER TABLE order_payments ADD CONSTRAINT order_payments_transaction_type_check
 CHECK(transaction_type IN ('DEPOSIT','REFUND','TRANSFER_IN','TRANSFER_OUT'));
ALTER TABLE order_payments ADD COLUMN transfer_id UUID, ADD COLUMN transfer_order_code VARCHAR(24);
ALTER TABLE order_payments
 ADD CONSTRAINT order_payments_transfer_pair CHECK((transaction_type IN ('TRANSFER_IN','TRANSFER_OUT'))=(transfer_id IS NOT NULL)),
 ADD CONSTRAINT order_payments_transfer_order CHECK((transfer_id IS NULL)=(transfer_order_code IS NULL)),
 ADD CONSTRAINT order_payments_transfer_no_proof CHECK(transfer_id IS NULL OR proof_key IS NULL);
CREATE UNIQUE INDEX order_payment_transfer ON order_payments(transfer_id,transaction_type) WHERE transfer_id IS NOT NULL;
