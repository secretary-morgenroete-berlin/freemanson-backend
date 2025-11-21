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

const getNewsBlogById = async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM news_blogs WHERE id = ?", [id]);

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      });
    }

    const post = rows[0];

    // Format created_at into a readable format
    const formattedPost = {
      id: post.id,
      title: post.title,
      content: post.content,
      image: post.image,
      tag: post.tag,
      date: new Date(post.created_at).toLocaleDateString("en-GB", {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    };

    res.json({
      success: true,
      data: formattedPost,
    });
  } catch (err) {
    console.error("Error fetching newsblog by ID:", err);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

// ----------------------------
//  events 
// ----------------------------
const getALLEvents = async (req, res) => {
    console.log('get events');
    
  try {
    const [rows] = await db.query(
      "SELECT e.*, u.email AS created_by_user FROM events e LEFT JOIN users u ON e.created_by = u.id ORDER BY start ASC"
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Database error" });
  }
}

const postNewEvents = async (req, res) => {
  const { title, place, details, start, end } = req.body;
  if (!title || !start || !end) {
    return res.status(400).json({ message: "Title, start, and end are required." });
  }

  try {
    const [result] = await db.query(
      "INSERT INTO events (title, place, details, start, end, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [title, place, details, start, end, req.user.id]
    );

    const [event] = await db.query("SELECT * FROM events WHERE id = ?", [result.insertId]);
    res.status(201).json(event[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Database error" });
  }
}

const deleteEvent = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query("DELETE FROM events WHERE id = ?", [id]);
    res.json({ message: "Event deleted successfully." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Database error" });
  }
}




// ✅ Create magazine folder
const createMagazineFolder = async (req, res) => {
  try {
    const { name, view_only } = req.body;
    const created_by = req.user.id;
    await db.query('INSERT INTO magazine_folders (name, view_only, created_by) VALUES (?, ?, ?)', [name, view_only, created_by]);
    res.json({ message: '📁 Magazine folder created successfully' });
  } catch (err) {
    console.error('Error creating magazine folder:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ✅ Update magazine folder
const updateMagazineFolder = async (req, res) => {
  try {
    const { name, view_only } = req.body;
    await db.query('UPDATE magazine_folders SET name=?, view_only=? WHERE id=?', [name, view_only, req.params.id]);
    res.json({ message: '📂 Magazine folder updated successfully' });
  } catch (err) {
    console.error('Error updating magazine folder:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ✅ Delete magazine folder
const deleteMagazineFolder = async (req, res) => {
  try {
    await db.query('DELETE FROM magazine_folders WHERE id=?', [req.params.id]);
    res.json({ message: '🗑️ Magazine folder deleted successfully' });
  } catch (err) {
    console.error('Error deleting magazine folder:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ✅ Get all magazine folders
const getAllMagazineFolders = async (req, res) => {
  try {
    const [folders] = await db.query('SELECT * FROM magazine_folders ORDER BY created_at DESC');
    res.json(folders);
  } catch (err) {
    console.error('Error fetching magazine folders:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ====================== MAGAZINE FILES ======================

// ✅ Upload magazine PDF
const uploadMagazinePDF = async (req, res) => {
  try {
    const { folderId } = req.params;
    const uploaded_by = req.user.id;
    const file = req.file;

    if (!file) return res.status(400).json({ message: 'No file uploaded' });

    const fileName = `${Date.now()}_${file.originalname}`;
    const uploadedUrl = await uploadFile(file.buffer, fileName);

    await db.query(
      'INSERT INTO magazine_files (folder_id, name, path, uploaded_by) VALUES (?, ?, ?, ?)',
      [folderId, file.originalname, uploadedUrl, uploaded_by]
    );

    res.json({ message: '✅ Magazine file uploaded successfully', path: uploadedUrl });
  } catch (err) {
    console.error('Error uploading magazine PDF:', err);
    res.status(500).json({ message: 'Server error during file upload' });
  }
};

// ✅ List magazine files in folder
const listMagazineFiles = async (req, res) => {
  try {
    const folderId = req.params.folderId;
    const [files] = await db.query(
      'SELECT id, name, path, uploaded_by, uploaded_at FROM magazine_files WHERE folder_id = ? ORDER BY uploaded_at DESC',
      [folderId]
    );
    res.json(files);
  } catch (err) {
    console.error('Error listing magazine files:', err);
    res.status(500).json({ message: 'Server error while fetching files' });
  }
};

// ✅ Download magazine file
const downloadMagazineFile = async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.query('SELECT name, path, folder_id FROM magazine_files WHERE id = ?', [id]);
    if (!rows.length) return res.status(404).json({ message: 'File not found' });

    const file = rows[0];
    const [folders] = await db.query('SELECT view_only FROM magazine_folders WHERE id = ?', [file.folder_id]);
    const viewOnly = folders.length > 0 ? Number(folders[0].view_only) === 1 : false;

    const https = require('https');
    res.setHeader('Content-Type', 'application/pdf');
    if (viewOnly) {
      res.setHeader('Content-Disposition', `inline; filename="${file.name}"`);
    } else {
      res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
    }

    https.get(file.path, (stratoRes) => {
      stratoRes.pipe(res);
    }).on('error', (err) => {
      console.error('Error streaming file from Strato:', err);
      res.status(500).json({ message: 'Error fetching file' });
    });
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ✅ Delete magazine PDF
const deleteMagazineFile = async (req, res) => {
  try {
    const fileId = req.params.id;
    const userId = req.user.id;

    const [fileRows] = await db.query('SELECT * FROM magazine_files WHERE id = ?', [fileId]);
    if (!fileRows.length) return res.status(404).json({ message: 'File not found' });

    const file = fileRows[0];

    if (req.user.role !== 'admin' && file.uploaded_by !== userId) {
      return res.status(403).json({ message: 'Unauthorized to delete this file' });
    }

    await deleteFile(file.path.split('/').pop());
    await db.query('DELETE FROM magazine_files WHERE id = ?', [fileId]);

    res.json({ message: '🗑️ Magazine file deleted successfully' });
  } catch (err) {
    console.error('Delete magazine file error:', err);
    res.status(500).json({ message: 'Server error while deleting file' });
  }
};


module.exports = {createFolder, updateFolder, deleteFolder,getAllFolders,
    uploadPDF, listFilesInFolder, downloadFile, deletePDFFile,
    deleteNewsBlog, getAllNewsBlogs, createNewsBlog, updateNewsBlog,
    deleteEvent, postNewEvents, getALLEvents, getNewsBlogById,
    deleteMagazineFile, downloadMagazineFile, listMagazineFiles, uploadMagazinePDF, 
    getAllMagazineFolders, deleteMagazineFolder, updateMagazineFolder, createMagazineFolder
  }