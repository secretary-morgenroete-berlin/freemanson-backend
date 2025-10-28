const express = require('express');
const router = express.Router();
const { check, validationResult } = require('express-validator');
const userController = require('../controller/user.controller');

router.get('test',(req, res) => {
  res.json({ message: 'Hello from Render backend!' });
})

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

module.exports = router;