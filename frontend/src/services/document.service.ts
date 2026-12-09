import type {
  DocumentRecord,
  UploadDocumentsResponse
} from "../types/document";
import { API_ENDPOINTS } from "./api";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isDocumentRecord = (value: unknown): value is DocumentRecord =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.filename === "string" &&
  typeof value.fileType === "string" &&
  typeof value.fileSize === "number" &&
  (typeof value.extractedText === "string" || value.extractedText === null) &&
  typeof value.status === "string" &&
  typeof value.createdAt === "string" &&
  typeof value.updatedAt === "string";

const isUploadDocumentsResponse = (
  value: unknown
): value is UploadDocumentsResponse =>
  isRecord(value) &&
  value.success === true &&
  Array.isArray(value.documents) &&
  value.documents.every(isDocumentRecord);

const getResponseMessage = (value: unknown): string | undefined =>
  isRecord(value) && typeof value.message === "string"
    ? value.message
    : undefined;

export const uploadDocuments = async (
  files: File[]
): Promise<DocumentRecord[]> => {
  const formData = new FormData();
  files.forEach((file) => formData.append("documents", file));

  const response = await fetch(API_ENDPOINTS.documentUpload, {
    method: "POST",
    body: formData,
    headers: {
      Accept: "application/json"
    }
  });

  let responseBody: unknown = null;
  try {
    responseBody = await response.json();
  } catch {
    if (response.ok) {
      throw new Error("The upload service returned an invalid JSON response.");
    }
  }

  if (!response.ok) {
    throw new Error(
      getResponseMessage(responseBody) ??
        `Upload failed with HTTP ${response.status}.`
    );
  }

  if (!isUploadDocumentsResponse(responseBody)) {
    throw new Error("The upload service returned an invalid response.");
  }

  return responseBody.documents;
};
