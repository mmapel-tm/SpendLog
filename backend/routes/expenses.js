/*
 * routes/expenses.js
 * GET    /api/expenses       list expenses (optional ?start=&end= dates)
 * POST   /api/expenses       add an expense
 * PUT    /api/expenses/:id  update an expense
 * DELETE /api/expenses/:id  delete an expense
 */

const express = require('express');
const db = require('../db');
const helpers = require('../helpers');

const router = express.Router();

// Cleans and checks the form data.
// Returns { errors, data }. When errors is empty, data is safe to save.
function checkExpense(body) {
    const errors = [];

    const data = {
        expense_date: String(body.expense_date || '').trim(),
        description: String(body.description || '').trim(),
        category: String(body.category || '').trim().replace(/\s+/g, ' '),
        amount: String(body.amount || '').trim(),
    };

    if (!helpers.validDate(data.expense_date)) {
        errors.push('Please choose a valid date.');
    }

    if (data.description === '' || data.description.length > 180) {
        errors.push('Description is required (maximum 180 characters).');
    }

    if (data.category === '' || data.category.length > 80) {
        errors.push('Please choose a category or type a new one (maximum 80 characters).');
    }

    const amount = Number(data.amount);

    if (data.amount === '' || isNaN(amount) || amount <= 0 || amount > 9999999999) {
        errors.push('Enter an amount greater than zero.');
    }

    data.amount = amount.toFixed(2);

    return { errors: errors, data: data };
}

// List expenses, newest first.
router.get('/', async function (req, res) {
    const filter = helpers.buildWhere(req.query);

    const result = await db.query(
        `SELECT id,
                TO_CHAR(expense_date, 'YYYY-MM-DD') AS expense_date,
                description,
                category,
                amount
         FROM expenses
         ${filter.where}
         ORDER BY expenses.expense_date DESC, id DESC`,
        filter.params
    );

    res.json({ expenses: result.rows });
});

// Add a new expense (creates the category too when it is new).
router.post('/', async function (req, res) {
    const checked = checkExpense(req.body);

    if (checked.errors.length > 0) {
        return res.status(422).json({ errors: checked.errors });
    }

    const data = checked.data;
    const category = await helpers.findOrCreateCategory(data.category);

    await db.query(
        `INSERT INTO expenses (expense_date, description, category, amount)
         VALUES ($1, $2, $3, $4)`,
        [data.expense_date, data.description, category, data.amount]
    );

    res.status(201).json({ ok: true });
});

// Update one expense.
router.put('/:id', async function (req, res) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(404).json({ errors: ['That expense could not be found.'] });
    }

    const checked = checkExpense(req.body);

    if (checked.errors.length > 0) {
        return res.status(422).json({ errors: checked.errors });
    }

    const data = checked.data;
    const category = await helpers.findOrCreateCategory(data.category);

    const result = await db.query(
        `UPDATE expenses
         SET expense_date = $1, description = $2, category = $3, amount = $4
         WHERE id = $5`,
        [data.expense_date, data.description, category, data.amount, id]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({ errors: ['That expense could not be found.'] });
    }

    res.json({ ok: true });
});

// Delete one expense.
router.delete('/:id', async function (req, res) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(404).json({ errors: ['That expense could not be found.'] });
    }

    await db.query('DELETE FROM expenses WHERE id = $1', [id]);

    res.json({ ok: true });
});

module.exports = router;
