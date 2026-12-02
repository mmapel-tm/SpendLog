/*
 * routes/insights.js
 * GET /api/insights?month=YYYY-MM
 * Returns that month's total, number of expenses, top category and biggest expense.
 */

const express = require('express');
const db = require('../db');

const router = express.Router();

// '2026-11' + 1 -> '2026-12' (works across years too).
function shiftMonth(month, amount) {
    const parts = month.split('-');
    const date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1 + amount, 1));

    return date.toISOString().slice(0, 7);
}

// First day of the month up to (not including) the first day of next month.
function monthRange(month) {
    return [month + '-01', shiftMonth(month, 1) + '-01'];
}

// Total amount and number of expenses inside the range.
function getTotal(range) {
    return db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*)::int AS count
         FROM expenses
         WHERE expense_date >= $1 AND expense_date < $2`,
        range
    );
}

// The month must look like 2026-11, otherwise it is rejected.
router.get('/', async function (req, res) {
    const month = String(req.query.month || '');

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return res.status(422).json({ errors: ['Please send a month like 2026-11.'] });
    }

    const range = monthRange(month);

    const results = await Promise.all([
        getTotal(range),
        // Top category: the one with the highest total.
        db.query(
            `SELECT category, SUM(amount) AS total
             FROM expenses
             WHERE expense_date >= $1 AND expense_date < $2
             GROUP BY category
             ORDER BY total DESC, category
             LIMIT 1`,
            range
        ),
        // Biggest expense: the single highest amount.
        db.query(
            `SELECT description,
                    category,
                    amount,
                    TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date
             FROM expenses
             WHERE expense_date >= $1 AND expense_date < $2
             ORDER BY amount DESC, id DESC
             LIMIT 1`,
            range
        ),
    ]);

    res.json({
        total: results[0].rows[0].total,
        count: results[0].rows[0].count,
        top: results[1].rows[0] || null,
        biggest: results[2].rows[0] || null,
    });
});

module.exports = router;
