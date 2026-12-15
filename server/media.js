import path from 'node:path';
import { fileURLToPath } from 'node:url';

// All media files (uploaded/sent PDFs and photos for AI-OCR) live under data/media/.
// Each kind of media has its own sub-folder:
//   data/media/documents/   sent PDF documents (Purchase Orders etc.)
//   data/media/ocr-images/  photos saved from phones for AI-OCR
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const MEDIA_DIR = path.join(__dirname, '..', 'data', 'media');
export const DOCS_DIR = path.join(MEDIA_DIR, 'documents');
export const OCR_IMAGE_DIR = path.join(MEDIA_DIR, 'ocr-images');
