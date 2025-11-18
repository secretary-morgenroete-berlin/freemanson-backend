const nodemailer = require('nodemailer');
require('dotenv').config();
const db = require('../utils/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');


// ✅ Define the function correctly and export it
const contactUs = async (req, res) => {
  
  const { name, email, message } = req.body;

  try {
    // ✅ Create transporter using environment variables
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,         // e.g., smtp.strato.de
      port: Number(process.env.EMAIL_PORT), // 465 or 587
      secure: Number(process.env.EMAIL_PORT) === 465, // true for 465, false for 587
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const info = await transporter.sendMail({
      from: `"Website Contact" <${process.env.EMAIL_USER}>`,
      to: process.env.ADMIN_EMAIL, // no need for extra <>
      subject: `New Contact Form Message from ${name}`,
      text: `
        You have received a new message from your website contact form:

        Name: ${name}
        Email: ${email}
        Message:
        ${message}
              `,
            });

    console.log("✅ Message sent:", info.messageId);
    res.status(200).json({ message: "Email sent successfully!" });
  } catch (err) {
    console.error("❌ Error sending email:", err);
    res.status(500).json({ error: "Failed to send email" });
  }
};

const testDB = async(req, res) => {
  

  const createTableQuery = `
  CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100),
    email VARCHAR(100) UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
  `;

  db.query(createTableQuery, (err) => {
    if (err) {
      console.error('❌ Error creating table:', err);
    } else {
      console.log('✅ Table "users" created successfully!');
    }
    db.end();
  });

}

const getAllUsers = async (req, res) => {
  try {
    const [results] = await db.query(`
      SELECT id, first_name, last_name, role, email, address, phone_no
      FROM users
    `);
    res.json(results);
  } catch (err) {
    console.error('Database query failed:', err);
    res.status(500).json({ message: 'Database query failed' });
  }
};


const addUser = async (req, res) => {
  
  try {
    const { role, password, first_name, last_name, email, address, referral, phone_no } = req.body;

    // ✅ Input validation
    if (!role || !['admin', 'member'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role. Must be "admin" or "member".' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    // ✅ Check if email or phone already exists
    const [existingUsers] = await db.query(
      `SELECT * FROM users WHERE email = ? OR phone_no = ?`,
      [email, phone_no]
    );

    if (existingUsers.length > 0) {
      return res
        .status(400)
        .json({ message: 'User is already registered with this email or phone number.' });
    }

    // ✅ Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // ✅ Insert new user
    const sql = `
      INSERT INTO users (role, password, first_name, last_name, email, address, referral, phone_no)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    await db.query(sql, [
      role,
      hashedPassword,
      first_name,
      last_name,
      email,
      address,
      referral || null,
      phone_no,
    ]);

    res.status(201).json({ message: '✅ User created successfully.' });
  } catch (error) {
    console.error('❌ Server error:', error);
    res.status(500).json({ message: 'Server error.' });
  }
};

const getUserById = async(req, res)=>{
  const { id } = req.params;
  db.query('SELECT * FROM users WHERE id = ?', [id], (err, results) => {
    if (err) {
      console.error(err);
      res.status(500).json({message: 'Database query failed'});
    } else if (results.length === 0) {
      res.status(404).json({message: 'User not found'});
    } else {
      res.json(results[0]);
    }
  });
}

const login = async (req, res) => {

  const { email, password } = req.body;

  // Validate input
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    // Check if user exists
    const sql = 'SELECT * FROM users WHERE email = ?';
    const [results] = await db.query(sql, [email]); // await promise

    if (results.length === 0) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = results[0];

    // Compare password
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      process.env.JWT_SECRET
    );


    res.status(200).json({
      message: 'Login successful!',
      token,
      user: {
        id: user.id,
        role: user.role,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
      },
    });
  } catch (err) {
    console.error('❌ Database error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};


// const resetPassword = async(req, res)=> {
//   try {
//     const { userId, newPassword } = req.body;

//     if (!userId || !newPassword) {
//       return res.status(400).json({message: 'User ID and new password are required.'});
//     }

//     // Hash new password
//     const hashedPassword = await bcrypt.hash(newPassword, 10);

//     // Update password in database
//     const sql = 'UPDATE users SET password = ? WHERE id = ?';
//     db.query(sql, [hashedPassword, userId], (err, result) => {
//       if (err) {
//         console.error('❌ Database error:', err);
//         return res.status(500).json({message:'Server error.'});
//       }

//       if (result.affectedRows === 0) {
//         return res.status(404).json({message: 'User not found.'});
//       }

//       res.status(200).json({message: 'Password reset successfully.'});
//     });
//   } catch (error) {
//     console.error('❌ Error:', error);
//     res.status(500).json({message: 'Something went wrong.'});
//   }
// }

// FORGOT PASSWORD (generate reset token)
const forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    // 1️⃣ Check if admin exists
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE email = ? AND role = "admin"',
      [email]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Admin not found' });
    }

    const admin = rows[0];

    // 2️⃣ Create a short-lived reset token (15 minutes)
    const resetToken = jwt.sign({ id: admin.id }, process.env.JWT_SECRET, { expiresIn: '15m' });
    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

    // 3️⃣ Create transporter inside this function
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,         // e.g. smtp.strato.de
      port: Number(process.env.EMAIL_PORT), // e.g. 465 or 587
      secure: Number(process.env.EMAIL_PORT) === 465, // true for 465, false for 587
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    // 4️⃣ Compose email
    const mailOptions = {
      from: `"Freemasons Admin" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Password Reset Request',
      html: `
        <p>Hello ${admin.name || 'Admin'},</p>
        <p>You requested to reset your password. Please click the link below:</p>
        <p><a href="${resetLink}" target="_blank">Reset Password</a></p>
        <p>This link will expire in 15 minutes.</p>
        <p>If you didn’t request this, please ignore this email.</p>
      `,
    };

    // 5️⃣ Send the email
    await transporter.sendMail(mailOptions);

    // 6️⃣ Respond
    res.json({ message: 'Password reset email sent successfully' });

  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};


// RESET PASSWORD
const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await pool.query('UPDATE users SET password = ? WHERE id = ? AND role = "admin"', [
      hashedPassword,
      decoded.id,
    ]);

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    if (error.name === 'TokenExpiredError') {
      return res.status(400).json({ message: 'Reset link expired' });
    }
    res.status(400).json({ message: 'Invalid or expired token' });
  }
};

module.exports = { contactUs, getAllUsers , addUser, getUserById, login, resetPassword, forgotPassword }
