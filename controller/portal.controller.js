require('dotenv').config();
const db = require('../utils/db');
const fs = require("fs");
const multer = require("multer")

// Temporary storage (before inserting into DB)
const upload = multer({ dest: "uploads/" });

const createFolder = async (req, res) => {
    console.log('create folder');
    
    const { name, view_only } = req.body;
    const created_by = req.user.id;
    await db.query('INSERT INTO folders (name, view_only, created_by) VALUES (?, ?, ?)', [name, view_only, created_by]);
    res.json({ message: 'Folder created' });
}

const updateFolder = async (req, res) => {
    const { name, view_only } = req.body;
    await db.query('UPDATE folders SET name=?, view_only=? WHERE id=?', [name, view_only, req.params.id]);
    res.json({ message: 'Folder updated' });
}

const deleteFolder = async (req, res) => {
    await db.query('DELETE FROM folders WHERE id=?', [req.params.id]);
    res.json({ message: 'Folder deleted' });
}

const getAllFolders = async (req, res) => {
    const [folders] = await db.query('SELECT * FROM folders ORDER BY created_at DESC');
    res.json(folders);
}

const uploadPDF = async (req, res) => {
  try {
    const { folderId } = req.params;
    const uploaded_by = req.user.id;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    // Read binary data
    const fileData = fs.readFileSync(file.path);

    // Insert into MySQL as BLOB
    await db.query(
      "INSERT INTO files (folder_id, name, data, uploaded_by) VALUES (?, ?, ?, ?)",
      [folderId, file.originalname, fileData, uploaded_by]
    );

    // Delete temp file after saving to DB
    fs.unlinkSync(file.path);

    res.json({ message: "✅ File uploaded successfully" });
  } catch (error) {
    console.error("Upload error:", error);
    res.status(500).json({ message: "Server error during file upload" });
  }
};

const listFilesInFolder = async (req, res) => {
  try {
    const folderId = req.params.folderId;

    // Only select metadata, not the file BLOB
    const [files] = await db.query(
      'SELECT id, name, uploaded_by, uploaded_at FROM files WHERE folder_id = ? ORDER BY uploaded_at DESC',
      [folderId]
    );

    res.json(files);
  } catch (error) {
    console.error('Error listing files:', error);
    res.status(500).json({ message: 'Server error while fetching files' });
  }
};

// Download file (check view_only)
const downloadFile = async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch file from DB
    const [rows] = await db.query(
      "SELECT name, data, folder_id FROM files WHERE id = ?",
      [id]
    );

    if (!rows.length) return res.status(404).json({ message: "File not found" });

    const file = rows[0];

    // Fetch folder info to check if it's view-only
    const [folders] = await db.query(
      "SELECT view_only FROM folders WHERE id = ?",
      [file.folder_id]
    );

    const viewOnly = folders.length > 0 ? Number(folders[0].view_only) === 1 : false;

    // Set headers
    res.setHeader("Content-Type", "application/pdf");

    if (viewOnly) {
      // Inline preview for view-only folders
      res.setHeader("Content-Disposition", `inline; filename="${file.name}"`);
    } else {
      // Force download for normal folders
      res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
    }

    res.send(file.data);
  } catch (err) {
    console.error("Download error:", err);
    res.status(500).json({ message: "Server error" });
  }
};


const deleteFile = async (req, res)=>{
    
  try {
    const fileId = req.params.id;
    const userId = req.user.id; // from verifyToken middleware

    // Check if file exists
    const [fileRows] = await db.query("SELECT * FROM files WHERE id = ?", [fileId]);
    if (fileRows.length === 0) {
      return res.status(404).json({ message: "File not found" });
    }

    const file = fileRows[0];

    // If the user is not admin and not the uploader, deny access
    if (req.user.role !== "admin" && file.uploaded_by !== userId) {
      return res.status(403).json({ message: "Unauthorized to delete this file" });
    }

    // Delete file from database
    await db.query("DELETE FROM files WHERE id = ?", [fileId]);

    res.json({ message: "🗑️ File deleted successfully" });
  } catch (error) {
    console.error("Delete file error:", error);
    res.status(500).json({ message: "Server error while deleting file" });
  }

}






module.exports = {createFolder, updateFolder, deleteFolder, getAllFolders, uploadPDF, listFilesInFolder, downloadFile, deleteFile}