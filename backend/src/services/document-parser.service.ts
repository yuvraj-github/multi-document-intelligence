
import path from "path";
import { PDFParse } from "pdf-parse";

export const extractDocumentText = async (
  file: Express.Multer.File
): Promise<string> => {
  const extension = path.extname(file.originalname).toLowerCase();

  switch (extension) {
    case ".pdf": {
      const parser = new PDFParse({
        data: file.buffer,
      });

      try {
        const result = await parser.getText();
        const text = result.text.trim();
        if (!text) throw new Error("The PDF appears to contain no extractable text.");
        return text;
      } finally {
        await parser.destroy();
      }
    }

    case ".txt":
    case ".csv": {
      const text = file.buffer.toString("utf-8").replace(/\uFFFD/g, "").trim();
      if (!text) throw new Error("The document is empty or unreadable.");
      return text;
    }

    default:
      throw new Error("Unsupported document format.");
  }
};
