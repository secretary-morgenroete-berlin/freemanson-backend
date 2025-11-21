require("dotenv").config();
const db = require("../utils/db");

// GET Become Member content
exports.getBecomeMember = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT content FROM become_member_content WHERE id = 1");

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "No content found" });
    }

    let content = rows[0].content;
    if (typeof content === "string") {
      try {
        content = JSON.parse(content);
      } catch {
        console.warn("Already parsed or invalid JSON.");
      }
    }

    res.json({ success: true, data: content });
  } catch (err) {
    console.error("Error fetching Become Member content:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// UPDATE Become Member content
exports.updateBecomeMember = async (req, res) => {
  try {
    const updatedContent = req.body;
    if (!updatedContent) return res.status(400).json({ success: false, message: "No content provided" });

    await db.query("UPDATE become_member_content SET content = ? WHERE id = 1", [
      JSON.stringify(updatedContent),
    ]);

    res.json({ success: true, message: "Become Member page updated successfully", data: updatedContent });
  } catch (err) {
    console.error("Error updating Become Member content:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
