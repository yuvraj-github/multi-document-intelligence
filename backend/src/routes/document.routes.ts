import { Router } from "express";
import { analyzeDocumentsController } from "../controllers/ai-analysis.controller";
import { uploadDocumentsController } from "../controllers/document.controller";
import { uploadDocuments } from "../middleware/upload.middleware";

const router = Router();

router.post("/upload", uploadDocuments, uploadDocumentsController);
router.post("/analyze", analyzeDocumentsController);

export default router;
