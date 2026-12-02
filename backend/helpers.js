/*
 * helpers.js
 * Small functions shared by the route files.
 */

const db = require('./db');

// True only for a real calendar date written as 'YYYY-MM-DD'.
// Rejects things like '2026-02-31'.
function validDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(value + 'T00:00:00Z');

    return !isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Builds the SQL WHERE part from ?start=...&end=... in the URL.
// Returns { where, params } ready for db.query(). Both dates are optional.
function buildWhere(query) {
    const conditions = [];
    const params = [];

    if (validDate(query.start)) {
        params.push(query.start);
        conditions.push('expense_date >= $' + params.length);
    }

    if (validDate(query.end)) {
        params.push(query.end);
        conditions.push('expense_date <= $' + params.length);
    }

    let where = '';

    if (conditions.length > 0) {
        where = 'WHERE ' + conditions.join(' AND ');
    }

    return { where: where, params: params };
}

// Returns the saved name of a category, creating it when it is new.
// "food" and "Food" count as the same category.
async function findOrCreateCategory(name) {
    const find = 'SELECT name FROM categories WHERE LOWER(name) = LOWER($1)';

    const found = await db.query(find, [name]);

    if (found.rows.length > 0) {
        return found.rows[0].name;
    }

    const created = await db.query(
        'INSERT INTO categories (name) VALUES ($1) ON CONFLICT DO NOTHING RETURNING name',
        [name]
    );

    if (created.rows.length > 0) {
        return created.rows[0].name;
    }

    // Someone else created it at the same moment, so read it again.
    const again = await db.query(find, [name]);

    return again.rows[0].name;
}

module.exports = { validDate, buildWhere, findOrCreateCategory };
