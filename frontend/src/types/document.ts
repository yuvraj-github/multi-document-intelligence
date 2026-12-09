export interface DocumentRecord {
  id: string;
  filename: string;
  fileType: string;
  fileSize: number;
  extractedText: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface UploadDocumentsResponse {
  success: true;
  documents: DocumentRecord[];
}
