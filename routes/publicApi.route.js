const express = require('express');
const router = express.Router();
const { check, validationResult } = require('express-validator');
const userController = require('../controller/user.controller');
const { verifyToken, verifyAdmin } = require('../middleware/auth')
const portalController = require('../controller/portal.controller')
const homepageController = require('../controller/homepage.controller')
const lodgeController = require('../controller/lodgeController')
const whatIsFreemasonryController = require('../controller/whatIsFreemasonry.controller')
const aboutController = require('../controller/about.controller')
const becomeMemberController = require('../controller/becomeMember.controller')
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


// ====================== MAGAZINE APIs start here ======================
// ===================== MAGAZINE FOLDER ROUTES =====================

// Create a new magazine folder
router.post('/magazine-folder/create', verifyToken, verifyAdmin, portalController.createMagazineFolder);

// Update magazine folder by ID
router.post('/magazine-folder/update/:id', verifyToken, verifyAdmin, portalController.updateMagazineFolder);

// Delete magazine folder by ID
router.post('/magazine-folder/delete/:id', verifyToken, verifyAdmin, portalController.deleteMagazineFolder);

// Get all magazine folders
router.post('/magazine-folder/get', verifyToken, portalController.getAllMagazineFolders);

// ===================== MAGAZINE FILE ROUTES =====================

// Upload magazine PDF to a specific folder
router.post(
  '/magazine-folder/:folderId/magazine-file/upload',
  verifyToken,
  verifyAdmin,
  upload.single('file'),
  portalController.uploadMagazinePDF
);

// List all files inside a specific magazine folder
router.post(
  '/magazine-folder/:folderId/magazine-file/list',
  verifyToken,
  portalController.listMagazineFiles
);

// Download magazine file by ID
router.get('/magazine-file/:id/download', verifyToken, portalController.downloadMagazineFile);

// Delete magazine file by ID
router.delete('/magazine-file/:id/delete', verifyToken, portalController.deleteMagazineFile);

// ====================== MAGAZINE APIs ends here ======================


router.post('/newsblogs/create', verifyToken, verifyAdmin, upload.single('image'), portalController.createNewsBlog);
router.post('/newsblogs/list', portalController.getAllNewsBlogs);
router.post('/newsblogs/delete', verifyToken, verifyAdmin, portalController.deleteNewsBlog);
router.get("/newsblogs/:id", portalController.getNewsBlogById);
router.post('/newsblogs/update', verifyToken, verifyAdmin, upload.single('image'), portalController.updateNewsBlog);

//Calender Events
router.get("/get-events", verifyToken, portalController.getALLEvents);
router.post("/events", verifyToken, verifyAdmin, portalController.postNewEvents);
router.delete("/:id", verifyToken, verifyAdmin, portalController.deleteEvent);

//Homepage content
router.get("/homepage/get", homepageController.getHomepage);
router.post("/homepage/update", verifyToken, verifyAdmin, homepageController.updateHomepage);
//homepage content ends here

//Lodge starts
router.get("/lodge/get", lodgeController.getLodge);
router.post("/lodge/update", verifyToken, verifyAdmin, lodgeController.updateLodge);
// Lodge ends

//what is Freemasonry starts
router.get(
  "/what-is-freemasonry/get",
  whatIsFreemasonryController.getFreemasonry
);

// UPDATE (protected)
router.post(
  "/what-is-freemasonry/update",
  verifyToken,
  verifyAdmin,
  whatIsFreemasonryController.updateFreemasonry
);
//what is Freemasonry ends

//About starts
router.get("/about/get", aboutController.getAbout);

router.post("/about/update", verifyToken, verifyAdmin, aboutController.updateAbout);
// About Ends

//become a member start
router.get("/become-member/get", becomeMemberController.getBecomeMember);

router.post(
  "/become-member/update",
  verifyToken,
  verifyAdmin,
  becomeMemberController.updateBecomeMember
);
//become a member ends

module.exports = router;