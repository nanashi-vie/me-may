-- "Khác" lets an outside line, such as a box of mixed books, have a category. Books on the website never use it.
ALTER TABLE category ADD COLUMN order_only BOOLEAN NOT NULL DEFAULT FALSE;
INSERT INTO category(code,name,slug,sort_order,order_only) VALUES
 ('OTHER','Khác','khac',9,TRUE);
