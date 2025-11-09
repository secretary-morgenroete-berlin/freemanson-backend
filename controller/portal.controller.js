require('dotenv').config();
const db = require('../utils/db');
const fs = require("fs");
const multer = require("multer")
const { uploadFile, deleteFile } = require("../utils/sftp");
const path = require("path");
const SftpClient = require('ssh2-sftp-client');



const remoteDir = process.env.STRATO_DIRECTORY;
const baseUrl = `${process.env.STRATO_DOMAIN}${process.env.STRATO_DIRECTORY}`;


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

    // Generate unique filename for Strato
    const fileName = `${Date.now()}_${file.originalname}`;

    // Upload to Strato
    const uploadedUrl = await uploadFile(file.buffer, fileName);

    // Save metadata to DB
    await db.query(
      "INSERT INTO files (folder_id, name, path, uploaded_by) VALUES (?, ?, ?, ?)",
      [folderId, file.originalname, uploadedUrl, uploaded_by]
    );

    res.json({ message: "✅ File uploaded successfully", path: uploadedUrl });
  } catch (err) {
    console.error("Upload PDF error:", err);
    res.status(500).json({ message: "Server error during file upload" });
  }
};


const listFilesInFolder = async (req, res) => {
  try {
    const folderId = req.params.folderId;

    // Select metadata + path (URL)
    const [files] = await db.query(
      'SELECT id, name, path, uploaded_by, uploaded_at FROM files WHERE folder_id = ? ORDER BY uploaded_at DESC',
      [folderId]
    );

    res.json(files);
  } catch (error) {
    console.error('Error listing files:', error);
    res.status(500).json({ message: 'Server error while fetching files' });
  }
};


const downloadFile = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      "SELECT name, path, folder_id FROM files WHERE id = ?",
      [id]
    );

    if (!rows.length) return res.status(404).json({ message: "File not found" });

    const file = rows[0];
    const [folders] = await db.query(
      "SELECT view_only FROM folders WHERE id = ?",
      [file.folder_id]
    );

    const viewOnly = folders.length > 0 ? Number(folders[0].view_only) === 1 : false;

    // Download the PDF from Strato via SFTP or HTTPS
    const https = require("https");

    res.setHeader("Content-Type", "application/pdf");
    if (viewOnly) {
      res.setHeader("Content-Disposition", `inline; filename="${file.name}"`);
    } else {
      res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
    }

    https.get(file.path, (stratoRes) => {
      stratoRes.pipe(res);
    }).on("error", (err) => {
      console.error("Error streaming file from Strato:", err);
      res.status(500).json({ message: "Error fetching file" });
    });
  } catch (err) {
    console.error("Download error:", err);
    res.status(500).json({ message: "Server error" });
  }
};


const deletePDFFile = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userId = req.user.id;

    const [fileRows] = await db.query("SELECT * FROM files WHERE id = ?", [fileId]);
    if (!fileRows.length) return res.status(404).json({ message: "File not found" });

    const file = fileRows[0];

    if (req.user.role !== "admin" && file.uploaded_by !== userId) {
      return res.status(403).json({ message: "Unauthorized to delete this file" });
    }

    // Delete file from Strato
    await deleteFile(file.path.split("/").pop()); // extract filename

    // Delete metadata from DB
    await db.query("DELETE FROM files WHERE id = ?", [fileId]);

    res.json({ message: "🗑️ File deleted successfully" });
  } catch (error) {
    console.error("Delete file error:", error);
    res.status(500).json({ message: "Server error while deleting file" });
  }
};


// ✅ Create new News/Blog post with image upload
const createNewsBlog = async (req, res) => {
  try {
    const { title, tag, content } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: "Title and content are required" });
    }

    let imageUrl = null;
    if (req.file) {
      const ext = path.extname(req.file.originalname);
      const filename = Date.now() + ext;
      imageUrl = await uploadFile(req.file.buffer, filename);
    }

    await db.query(
      `INSERT INTO news_blogs (title, tag, content, image) VALUES (?, ?, ?, ?)`,
      [title, tag || null, content, imageUrl]
    );

    res.status(201).json({ message: "✅ News/Blog created successfully" });
  } catch (err) {
    console.error("❌ Error creating post:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ✅ Get all posts
const getAllNewsBlogs = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, title, tag, content, image, created_at FROM news_blogs ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error("❌ Error fetching posts:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ✅ Delete post and image
const deleteNewsBlog = async (req, res) => {
  try {
    const { id } = req.body;

    
    if (!id) return res.status(400).json({ message: "Post ID required" });

    const [rows] = await db.query(`SELECT image FROM news_blogs WHERE id = ?`, [id]);
    if (rows.length === 0) return res.status(404).json({ message: "Post not found" });

    const imageUrl = rows[0].image;
    
    if (imageUrl) {
      const fileName = path.basename(imageUrl);

      
      await deleteFile(fileName);
    }

    await db.query(`DELETE FROM news_blogs WHERE id = ?`, [id]);
    res.json({ message: "✅ Post deleted successfully" });
  } catch (err) {
    console.error("❌ Error deleting post:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// ✅ Update post (optional new image)
const updateNewsBlog = async (req, res) => {
  try {
    const { id, title, tag, content } = req.body;
    if (!id || !title || !content) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    let imageUrl = null;
    if (req.file) {
      const ext = path.extname(req.file.originalname);
      const filename = Date.now() + ext;
      imageUrl = await uploadFile(req.file.buffer, filename);
    }

    if (imageUrl) {
      await db.query(
        `UPDATE news_blogs SET title=?, tag=?, content=?, image=? WHERE id=?`,
        [title, tag || null, content, imageUrl, id]
      );
    } else {
      await db.query(
        `UPDATE news_blogs SET title=?, tag=?, content=? WHERE id=?`,
        [title, tag || null, content, id]
      );
    }

    res.json({ message: "✅ Post updated successfully" });
  } catch (err) {
    console.error("❌ Error updating post:", err);
    res.status(500).json({ message: "Server error" });
  }
};






module.exports = {createFolder, updateFolder, deleteFolder,
     getAllFolders, uploadPDF, listFilesInFolder, downloadFile,
      deletePDFFile, deleteNewsBlog, getAllNewsBlogs, createNewsBlog, updateNewsBlog}