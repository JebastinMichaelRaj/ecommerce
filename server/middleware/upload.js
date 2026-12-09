const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const ApiError = require('../utils/ApiError');

const uploadDir = path.join(__dirname, '..', 'uploads');
const imageTypes = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${imageTypes[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) => (imageTypes[file.mimetype] ? cb(null, true) : cb(new ApiError(400, 'Only JPG, PNG, WebP or GIF images are allowed.'))),
});

const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => (/csv|excel|text\/plain/.test(file.mimetype) || /\.csv$/i.test(file.originalname) ? cb(null, true) : cb(new ApiError(400, 'Please upload a .csv file.'))),
});

module.exports = { imageUpload, csvUpload };
