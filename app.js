const express = require('express');
const body_parser = require('body-parser');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ quiet: true });

const db = require('./utils/db'); // ✅ Import database connection
const publicApi_routes = require('./routes/publicApi.route');

const port = process.env.PORT || 5000;
const app = express();

app.use(body_parser.json());
app.use(body_parser.urlencoded({ extended: false }));
app.use(cors());

// ✅ Middleware to verify DB connection (optional)
app.use((req, res, next) => {
  if (!db) {
    return res.status(500).send('Database connection not available');
  }
  next();
});

// ✅ Public APIs
app.use('/public/api', publicApi_routes);

console.log('abc');

app.listen(port, () => {
  console.log(`🚀 Server listening on port ${port}`);
});
