-- The official list of lots. Order lines keep the lot's name, so filters, sales cards and Excel read them as before.
CREATE TABLE order_lot (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 name VARCHAR(60) NOT NULL CHECK (btrim(name) <> ''),
 key TEXT NOT NULL UNIQUE CHECK (key <> ''),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 created_by BIGINT REFERENCES admin_user(id)
);
-- Every lot in use, mistyped ones included: the owner merges those. Same expression as OrderLots.sql.
INSERT INTO order_lot(name,key,created_at)
SELECT (array_agg(lot_label ORDER BY added_at DESC,id DESC))[1],k,min(added_at)
FROM (SELECT lot_label,added_at,id,btrim(regexp_replace(replace(lower(normalize(lot_label,NFD)),'Đ','đ'),'[\s\u00A0]+',' ','g')) k
      FROM order_items WHERE lot_label IS NOT NULL) l
WHERE k <> '' GROUP BY k;
