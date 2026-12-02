/*
 * routes/categories.js
 * GET /api/categories
 * Returns every category name, oldest first, for the dropdowns.
 */

const express = require('express');
const db = require('../db');

const router = express.Router();

// Example answer: { categories: ['Food', 'Education'] }
router.get('/', async function (req, res) {
    const result = await db.query('SELECT name FROM categories ORDER BY id');
    const categories = result.rows.map(function (row) {
        return row.name;
    });

    res.json({ categories: categories });
});

module.exports = router;
