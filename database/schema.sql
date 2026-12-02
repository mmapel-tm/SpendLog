-- schema.sql
-- Creates the tables for SpendLog.
-- Optional: the app also creates them by itself on the first request.
-- To run it by hand, paste it into the Neon SQL Editor.

-- Categories you create with "+ Add new category".
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Names are unique, ignoring upper / lower case.
CREATE UNIQUE INDEX IF NOT EXISTS categories_name_unique ON categories (LOWER(name));

-- Every recorded expense.
CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    expense_date DATE NOT NULL,
    description VARCHAR(180) NOT NULL,
    category VARCHAR(80) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Speeds up the date range filter and reports.
CREATE INDEX IF NOT EXISTS expenses_date_index ON expenses (expense_date);
