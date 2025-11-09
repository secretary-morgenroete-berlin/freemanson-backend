const express = require('express');
const router = express.Router();
const { check, validationResult } = require('express-validator');
const userController = require('../controller/user.controller');
const { verifyToken, verifyAdmin } = require('../middleware/auth')
const portalController = require('../controller/portal.controller')
const multer = require('multer');
const upload = multer();
const db = require('../utils/db');
// Multer memory storage (works on Vercel)
const storage = multer.memoryStorage();


router.get('/test', async (req, res) => {
  try {
    const [results] = await db.query('SELECT * FROM folders ORDER BY created_at DESC');
    res.json(results);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});



router.post('/contact-us', [
    check('name')
      .trim()
      .notEmpty()
      .withMessage('Name is required.')
      .isLength({ min: 2 })
      .withMessage('Name must be at least 2 characters long.'),
    
    check('email')
      .trim()
      .isEmail()
      .withMessage('A valid email address is required.'),
    
    check('message')
      .trim()
      .notEmpty()
      .withMessage('Message cannot be empty.')
      .isLength({ min: 5 })
      .withMessage('Message must be at least 5 characters long.'),
  ],  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      // Return validation errors as a response
      return res.status(400).json({
        success: false,
        errors: errors.array().map(err => err.msg),
      });
    }

    try {
      // If validation passes, proceed to send email
      await userController.contactUs(req, res);
    } catch (err) {
      next(err);
    }
  });

router.post('/get-all-users',verifyToken, userController.getAllUsers );

router.post('/add-user', verifyToken, verifyAdmin, userController.addUser)

router.post('/users/:id', userController.getUserById)

router.post('/login', userController.login)

router.post('/reset-password', verifyToken, verifyAdmin, userController.resetPassword)

// folders
router.post('/folders', verifyToken, verifyAdmin, portalController.createFolder)

// Folder routes
router.post('/folders/update/:id', verifyToken, verifyAdmin, portalController.updateFolder);

router.post('/folders/delete/:id', verifyToken, verifyAdmin, portalController.deleteFolder);

router.post('/folders/get', verifyToken, portalController.getAllFolders);

// File routes
router.post('/folders/:folderId/files/upload', verifyToken, verifyAdmin, upload.single('file'), portalController.uploadPDF);

router.post('/folders/:folderId/files/list', verifyToken, portalController.listFilesInFolder);

router.get('/files/:id/download', verifyToken, portalController.downloadFile);

router.delete("/files/:id/delete", verifyToken, portalController.deletePDFFile);


router.post('/newsblogs/create', verifyToken, verifyAdmin, upload.single('image'), portalController.createNewsBlog);
router.post('/newsblogs/list', portalController.getAllNewsBlogs);
router.post('/newsblogs/delete', verifyToken, verifyAdmin, portalController.deleteNewsBlog);
router.post('/newsblogs/update', verifyToken, verifyAdmin, upload.single('image'), portalController.updateNewsBlog);


module.exports = router;