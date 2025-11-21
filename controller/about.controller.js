require("dotenv").config();
const db = require("../utils/db");

// GET About content
exports.getAbout = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT content FROM about_content WHERE id = 1");

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "No content found" });
    }

    let content = rows[0].content;

    // MySQL returns JSON fields as objects automatically, but just in case:
    if (typeof content === "string") {
      try {
        content = JSON.parse(content);
      } catch (e) {
        console.warn("⚠️ Content already parsed or invalid JSON:", e.message);
      }
    }

    res.json({
      success: true,
      data: content,
    });
  } catch (err) {
    console.error("Error fetching About content:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// UPDATE About content
exports.updateAbout = async (req, res) => {
  try {
    const updatedContent = req.body;

    if (!updatedContent) {
      return res.status(400).json({ success: false, message: "No content provided" });
    }

    await db.query("UPDATE about_content SET content = ? WHERE id = 1", [
      JSON.stringify(updatedContent),
    ]);

    res.json({
      success: true,
      message: "About page updated successfully",
      data: updatedContent,
    });
  } catch (err) {
    console.error("Error updating About content:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
