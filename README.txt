SPENDLOG
Node.js + Express + PostgreSQL expense tracker


PROJECT STRUCTURE

  backend/               Express server
    server.js            starts the app (npm start)
    app.js               sets up pages, database and API routes
    db.js                database connection and automatic table setup
    helpers.js           shared functions (date check, filters, categories)
    routes/              one file per API: categories, expenses, reports, insights
  frontend/              what the browser loads
    index.html           the page
    assets/css/          style.css
    assets/js/           api.js, format.js, pickers.js, insights.js, script.js
    assets/images/       logo and icons
  database/              schema.sql and sample_data.sql (both optional)
  api/                   entry file for Vercel
  vercel.json            Vercel settings
  render.yaml            Render settings


RUN ON YOUR COMPUTER

  1. Install Node.js 20 or newer.
  2. Run: npm install
  3. Copy .env.example to .env and put your Neon connection string in DATABASE_URL.
  4. Run: npm start
  5. Open http://localhost:3000

  The tables are created automatically on the first request.
  You can also run database/schema.sql in the Neon SQL Editor.
  sample_data.sql is optional demo data.


NEON (DATABASE)

  1. Create a project at neon.tech.
  2. Click Connect and copy the connection string (it ends with ?sslmode=require).
  3. Use that string as DATABASE_URL.


DEPLOY TO VERCEL

  1. Push this folder to GitHub.
  2. In Vercel: Add New > Project > import the repo. Framework preset: Other.
  3. Environment Variables: add DATABASE_URL.
  4. Deploy.


DEPLOY TO RENDER

  1. Push this folder to GitHub.
  2. In Render: New > Web Service > connect the repo.
  3. Build command: npm install. Start command: npm start.
  4. Environment: add DATABASE_URL.
  5. Deploy. (render.yaml already has these settings.)


FEATURES

  - Add, edit and delete expenses.
  - Delete shows a pop-up that asks for confirmation first.
  - No default categories: create your own with "+ Add new category"
    in the Add expense window.
  - Insights box: top category, average per day and biggest expense for the month.
  - The expense table shows 5 expenses per page with page buttons.
  - Category, daily and monthly reports.
  - Date range filter, search, and category filter.
  - Saving and deleting do not reload the page.
