-- sample_data.sql
-- Optional demo expenses. Run schema.sql first, then paste this
-- into the Neon SQL Editor. Skip it if you want to start empty.
-- The categories are added to the dropdown automatically on the next server start.

INSERT INTO expenses (expense_date, description, category, amount) VALUES
    (CURRENT_DATE,     'Lunch',        'Food',           120.00),
    (CURRENT_DATE,     'Jeepney fare', 'Transportation',  25.00),
    (CURRENT_DATE - 1, 'Notebook',     'Education',       65.00);
