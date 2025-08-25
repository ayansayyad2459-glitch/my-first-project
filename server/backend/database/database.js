// FILE: backend/database/database.js

const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

// Connect to a database file. The file will be created if it doesn't exist.
const db = new sqlite3.Database('./database/project.db', (err) => {
    if (err) {
        console.error("Error opening database", err.message);
    } else {
        console.log("Connected to the SQLite database.");
        initializeDatabase();
    }
});

// Function to set up the database tables and dummy user
function initializeDatabase() {
    db.serialize(() => {
        // Create the users table if it doesn't exist
        db.run(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL
            )
        `, (err) => {
            if (err) {
                console.error("Error creating users table", err.message);
            } else {
                console.log("Users table is ready.");
                // Add a dummy user for testing after table creation
                insertDummyUser();
            }
        });

        // Create the user_activity table if it doesn't exist
        db.run(`
            CREATE TABLE IF NOT EXISTS user_activity (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                userId INTEGER,
                activity TEXT NOT NULL,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (userId) REFERENCES users (id)
            )
        `, (err) => {
            if (err) {
                console.error("Error creating user_activity table", err.message);
            } else {
                console.log("User activity table is ready.");
            }
        });
    });
}

// Function to insert a dummy user
function insertDummyUser() {
    const dummyEmail = 'test@example.com';
    const dummyPassword = 'password123';

    // Check if the user already exists
    db.get(`SELECT * FROM users WHERE email = ?`, [dummyEmail], (err, row) => {
        if (err) {
            return console.error("Error checking for dummy user", err.message);
        }
        if (!row) {
            // Hash the password before storing it
            bcrypt.hash(dummyPassword, 10, (err, hash) => {
                if (err) {
                    return console.error("Error hashing password", err.message);
                }
                db.run(`INSERT INTO users (email, password) VALUES (?, ?)`, [dummyEmail, hash], (err) => {
                    if (err) {
                        console.error("Error inserting dummy user", err.message);
                    } else {
                        console.log("Dummy user created: test@example.com / password123");
                    }
                });
            });
        } else {
            console.log("Dummy user already exists.");
        }
    });
}

module.exports = db;
