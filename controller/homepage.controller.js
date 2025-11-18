require('dotenv').config();
const db = require('../utils/db');
const fs = require("fs");
const multer = require("multer")
const { uploadFile, deleteFile } = require("../utils/sftp");
const path = require("path");


// Get homepage content
exports.getHomepage = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT content FROM homepage_content WHERE id = 1");
    if (!rows.length) return res.status(404).json({ message: "No homepage data found" });

    res.json({ success: true, data: rows[0].content });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update homepage content
exports.updateHomepage = async (req, res) => {
  try {
    const updatedContent = req.body; // ← receives entire homepage JSON from frontend

    if (!updatedContent) {
      return res.status(400).json({ message: "No content provided" });
    }

    // Save into MySQL JSON field
    await db.query(
      "UPDATE homepage_content SET content = ? WHERE id = 1",
      [JSON.stringify(updatedContent)]
    );

    res.json({
      success: true,
      message: "Homepage content saved successfully",
      data: updatedContent
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

