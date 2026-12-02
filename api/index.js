/*
 * api/index.js
 * Entry file for Vercel. It runs the same Express app as server.js,
 * and vercel.json sends every /api/* request here.
 */

module.exports = require('../backend/app');
