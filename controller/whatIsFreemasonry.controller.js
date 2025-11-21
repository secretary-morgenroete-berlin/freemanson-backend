require('dotenv').config();
const db = require('../utils/db');

// GET Freemasonry content
exports.getFreemasonry = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT content FROM what_is_freemasonry WHERE id = 1"
    );

    if (!rows.length) {
      return res.status(404).json({ message: "No content found" });
    }

    res.json({
      success: true,
      data: rows[0].content
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};

// UPDATE Freemasonry content
exports.updateFreemasonry = async (req, res) => {
  try {
    const updatedContent = req.body; // Full JSON from frontend

    if (!updatedContent) {
      return res.status(400).json({ message: "No content provided" });
    }

    await db.query(
      "UPDATE what_is_freemasonry SET content = ? WHERE id = 1",
      [JSON.stringify(updatedContent)]
    );

    res.json({
      success: true,
      message: "Content updated successfully",
      data: updatedContent
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
};
