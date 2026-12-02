/*
 * db.js
 * PostgreSQL (Neon) connection and automatic table setup.
 *
 * Usage in other files:
 *   const db = require('./db');
 *   const result = await db.query('SELECT ...', [params]);
 */

const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;
const isLocal = !connectionString || connectionString.includes('localhost');

// Hosted databases (Neon) need SSL; a local database does not.
const pool = new Pool({
    connectionString: connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
});

let setupPromise = null;

// Creates the tables and indexes if they are missing.
// Same as database/schema.sql, so running that file by hand is optional.
async function runSetup() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS categories (
            id SERIAL PRIMARY KEY,
            name VARCHAR(80) NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
        )
    `);

    // Category names are unique, ignoring upper / lower case.
    await pool.query(
        'CREATE UNIQUE INDEX IF NOT EXISTS categories_name_unique ON categories (LOWER(name))'
    );

    await pool.query(`
        CREATE TABLE IF NOT EXISTS expenses (
            id SERIAL PRIMARY KEY,
            expense_date DATE NOT NULL,
            description VARCHAR(180) NOT NULL,
            category VARCHAR(80) NOT NULL,
            amount NUMERIC(12, 2) NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
        )
    `);

    await pool.query(
        'CREATE INDEX IF NOT EXISTS expenses_date_index ON expenses (expense_date)'
    );

    // Add categories that already exist in old expenses.
    await pool.query(
        'INSERT INTO categories (name) SELECT DISTINCT category FROM expenses ON CONFLICT DO NOTHING'
    );
}

// Runs the setup once. If it fails, the next request tries again.
function setup() {
    if (!setupPromise) {
        setupPromise = runSetup().catch(function (error) {
            setupPromise = null;
            throw error;
        });
    }

    return setupPromise;
}

function query(text, params) {
    return pool.query(text, params);
}

module.exports = { query, setup };
