/**
 * Database Module
 * Exports the database instance for use in routes
 */

const Database = require('better-sqlite3');

const db = new Database(process.env.DB_PATH || './database.sqlite');

// Enable foreign keys
db.pragma('foreign_keys = ON');

module.exports = db;
