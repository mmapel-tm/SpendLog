/*
 * server.js
 * Starts the app on your computer or on a host like Render.
 * Run with: npm start
 */

require('dotenv').config(); // loads DATABASE_URL from the .env file

const app = require('./app');

const port = process.env.PORT || 3000;

app.listen(port, function () {
    console.log('SpendLog is running on http://localhost:' + port);
});
