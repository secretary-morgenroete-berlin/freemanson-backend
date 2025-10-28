const nodemailer = require('nodemailer');
require('dotenv').config();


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

module.exports = {contactUs}
