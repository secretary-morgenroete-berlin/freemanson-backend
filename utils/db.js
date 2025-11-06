require('dotenv').config();
const mysql = require('mysql2/promise'); // use promise wrapper

// Determine environment
const isProduction = process.env.NODE_ENV === 'production';

// Create promise-based connection
const connection = mysql.createPool({
  host: isProduction ? process.env.STRATO_DB_HOST : process.env.DB_HOST,
  user: isProduction ? process.env.STRATO_DB_USER : process.env.DB_USER,
  password: isProduction ? process.env.STRATO_DB_PASS : process.env.DB_PASS,
  database: isProduction ? process.env.STRATO_DB_NAME : process.env.DB_NAME,
  port: isProduction ? process.env.STRATO_DB_PORT : process.env.DB_PORT,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test connection
(async () => {
  try {
    const [rows] = await connection.query('SELECT 1'); // simple test query
    console.log('✅ Connected to MySQL successfully!');
  } catch (err) {
    console.error('❌ Database connection failed:', err.message);
  }
})();

module.exports = connection;
