/*
 * app.js
 * Builds the Express app: static pages, database setup and API routes.
 * Used by server.js (local / Render) and api/index.js (Vercel).
 */

const express = require('express');
const path = require('path');
const db = require('./db');

const app = express();

// Read JSON bodies and serve the frontend folder (index.html, CSS, JS, images).
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Before any /api request, make sure the tables exist (runs only once).
app.use('/api', async function (req, res, next) {
    await db.setup();
    next();
});

// API routes
app.use('/api/categories', require('./routes/categories'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/insights', require('./routes/insights'));

// Last stop for errors: log the real error, send a safe message to the browser.
app.use(function (error, req, res, next) {
    console.error(error);
    res.status(error.status || 500).json({ errors: ['Something went wrong on the server.'] });
});

module.exports = app;
