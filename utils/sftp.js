// utils/sftp-utils.js
const Client = require("ssh2-sftp-client");

const sftpConfig = {
  host: process.env.STRATO_HOST,
  port: process.env.STRATO_PORT || 22,
  username: process.env.STRATO_USERNAME,
  password: process.env.STRATO_PASS,
};

/**
 * Upload file to Strato WordPress uploads directory
 */
const uploadFile = async (fileBuffer, fileName) => {
  const sftp = new Client();
  // ⚠️ Don't start with /htdocs — SFTP root already points there
  const remoteDir = "/";
  const remotePath = `${remoteDir}/${fileName}`;
  const publicUrl = `${process.env.STRATO_IMAGE_URL}${fileName}`;

  console.log('remotePath->', remotePath);
  
  try {
    await sftp.connect(sftpConfig);
    await sftp.mkdir(remoteDir, true); // make directory if it doesn't exist
    await sftp.put(fileBuffer, remotePath);
    console.log(`✅ Uploaded to: ${publicUrl}`);
    return publicUrl;
  } catch (err) {
    console.error("❌ SFTP Upload Error:", err.message);
    throw err;
  } finally {
    await sftp.end().catch(() => {});
  }
};

/**
 * Delete file from Strato WordPress uploads directory
 */
const deleteFile = async (fileName) => {
  const sftp = new Client();
//   const remotePath = `${process.env.STRATO_DIRECTORY}${fileName}`;
  const remoteDir = "/";
  const remotePath = `${remoteDir}/${fileName}`;
  try {
    await sftp.connect(sftpConfig);
    await sftp.delete(remotePath);
    console.log(`✅ Deleted: ${remotePath}`);
  } catch (err) {
    console.error("⚠️ Delete Error:", err.message);
  } finally {
    await sftp.end().catch(() => {});
  }
};

module.exports = { uploadFile, deleteFile };
