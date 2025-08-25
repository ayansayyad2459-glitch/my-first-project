
const express = require('express');
const router = express.Router();
const db = require('../database/database.js');
const bcrypt = require('bcryptjs');

// POST /api/login - Handle user login
router.post('/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required." });
    }

    // Find the user by email
    db.get(`SELECT * FROM users WHERE email = ?`, [email], (err, user) => {
        if (err) {
            return res.status(500).json({ message: "Server error, please try again later." });
        }
        if (!user) {
            return res.status(401).json({ message: "Invalid credentials." });
        }

        // Compare submitted password with the hashed password in the database
        bcrypt.compare(password, user.password, (err, isMatch) => {
            if (err) {
                return res.status(500).json({ message: "Error during authentication." });
            }
            if (isMatch) {
                // Passwords match, log the activity
                const activity = 'User logged in';
                db.run(`INSERT INTO user_activity (userId, activity) VALUES (?, ?)`, [user.id, activity], (err) => {
                    if (err) {
                        console.error("Error logging user activity", err.message);
                    }
                });
                
                // Send a success response
                res.status(200).json({ message: "Login successful!", userId: user.id });
            } else {
                // Passwords don't match
                res.status(401).json({ message: "Invalid credentials." });
            }
        });
    });
});

module.exports = router;