import { Router } from 'express';
import multer from 'multer';
import { uploadImage } from '../controllers/uploadController';
import { authenticateJWT } from '../middleware/auth';

const router = Router();

// Configure multer memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// Route allows authenticated users to upload photos using either json base64 or multipart form-data
router.post('/', authenticateJWT, upload.single('image'), uploadImage);

export default router;
