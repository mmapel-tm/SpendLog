/*
 * routes/reports.js
 * GET /api/reports
 * Returns totals per category, per day and per month.
 * Accepts the same optional ?start=&end= dates as the expenses route.
 */

const express = require('express');
const db = require('../db');
const helpers = require('../helpers');

const router = express.Router();

// The three queries run at the same time to save waiting.
router.get('/', async function (req, res) {
    const filter = helpers.buildWhere(req.query);

    const category = db.query(
        `SELECT category, SUM(amount) AS total
         FROM expenses ${filter.where}
         GROUP BY category
         ORDER BY total DESC, category`,
        filter.params
    );

    const daily = db.query(
        `SELECT TO_CHAR(expense_date, 'YYYY-MM-DD') AS report_date, SUM(amount) AS total
         FROM expenses ${filter.where}
         GROUP BY report_date
         ORDER BY report_date DESC`,
        filter.params
    );

    const monthly = db.query(
        `SELECT TO_CHAR(expense_date, 'YYYY-MM') AS report_month, SUM(amount) AS total
         FROM expenses ${filter.where}
         GROUP BY report_month
         ORDER BY report_month DESC`,
        filter.params
    );

    const results = await Promise.all([category, daily, monthly]);

    res.json({
        category: results[0].rows,
        daily: results[1].rows,
        monthly: results[2].rows,
    });
});

module.exports = router;
