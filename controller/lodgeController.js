require("dotenv").config();
const db = require("../utils/db");

// Get Lodge page content
exports.getLodge = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT content FROM lodge_content WHERE id = 1");
    if (!rows.length)
      return res.status(404).json({ message: "No lodge data found" });

    res.json({ success: true, data: rows[0].content });
  } catch (err) {
    console.error("❌ Error fetching lodge data:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update Lodge page content
exports.updateLodge = async (req, res) => {
    
  try {
    const updatedContent = req.body; // JSON from frontend

    if (!updatedContent) {
      return res.status(400).json({ message: "No content provided" });
    }

    // Save into MySQL JSON field
    await db.query(
      "UPDATE lodge_content SET content = ? WHERE id = 1",
      [JSON.stringify(updatedContent)]
    );

    res.json({
      success: true,
      message: "Lodge content saved successfully",
      data: updatedContent,
    });
  } catch (err) {
    console.error("❌ Error updating lodge data:", err);
    res.status(500).json({ message: "Server error" });
  }
};
