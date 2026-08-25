import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { isCloudinaryConfigured } from '../config/cloudinary';

export const uploadImage = async (req: Request, res: Response) => {
  try {
    let imageBuffer: Buffer | null = null;
    let ext = 'jpg';

    // 1. Check if file is uploaded via Multer
    if (req.file) {
      imageBuffer = req.file.buffer;
      ext = path.extname(req.file.originalname).substring(1).toLowerCase() || 'jpg';
    } 
    // 2. Check if file is sent as base64 string in JSON body
    else if (req.body && req.body.image) {
      const { image } = req.body;
      const matches = image.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
      
      if (!matches || matches.length !== 3) {
        return res.status(400).json({
          success: false,
          message: 'Invalid image format. Must be a valid JPG, JPEG, PNG, or WEBP base64 image.'
        });
      }

      ext = matches[1].toLowerCase();
      if (ext === 'jpeg') ext = 'jpg';

      const base64Data = matches[2];
      imageBuffer = Buffer.from(base64Data, 'base64');
    }

    if (!imageBuffer) {
      return res.status(400).json({ success: false, message: 'No image data provided. Capture/upload a photo first.' });
    }

    // Allowed extensions check
    const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp'];
    if (!allowedExtensions.includes(ext)) {
      return res.status(400).json({
        success: false,
        message: `File type '${ext}' not supported. Allowed formats: JPG, JPEG, PNG, WEBP.`
      });
    }

    // Max file size check: 5MB
    const MAX_SIZE = 5 * 1024 * 1024;
    if (imageBuffer.length > MAX_SIZE) {
      return res.status(400).json({
        success: false,
        message: `Image size exceeds the maximum 5MB limit (${(imageBuffer.length / (1024 * 1024)).toFixed(1)}MB).`
      });
    }

    const filename = `waste_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;

    // 3. Try uploading to Cloudinary if configured
    if (isCloudinaryConfigured()) {
      try {
        console.log('[Upload Controller] Uploading image to Cloudinary...');
        
        // Convert buffer to data URI for Cloudinary upload
        const base64Image = `data:image/${ext};base64,${imageBuffer.toString('base64')}`;
        
        const uploadResult = await cloudinary.uploader.upload(base64Image, {
          folder: 'ecoroute/reports',
          public_id: filename.split('.')[0]
        });

        return res.status(201).json({
          success: true,
          message: 'Image uploaded successfully to Cloudinary',
          url: uploadResult.secure_url,
          filename: uploadResult.public_id,
          sizeBytes: imageBuffer.length
        });
      } catch (err: any) {
        console.error('[Upload Controller] Cloudinary upload failed, falling back to local storage:', err.message);
      }
    }

    // 4. Fallback to Local Storage
    console.log('[Upload Controller] Saving image to local disk storage fallback...');
    const uploadsDir = path.join(process.cwd(), 'uploads');
    
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const filePath = path.join(uploadsDir, filename);
    fs.writeFileSync(filePath, imageBuffer);

    const localUrl = `/uploads/${filename}`;

    return res.status(201).json({
      success: true,
      message: 'Image uploaded successfully to local storage (Cloudinary fallback)',
      url: localUrl,
      filename,
      sizeBytes: imageBuffer.length
    });

  } catch (error: any) {
    console.error('[Upload Controller Error]:', error);
    return res.status(500).json({ success: false, message: error.message || 'Image upload failed' });
  }
};
