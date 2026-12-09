import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent
} from "react";
import {
  ArrowUpRight,
  BrainCircuit,
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  Files,
  Info,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X
} from "lucide-react";
import { analyzeDocuments as analyzeDocumentsRequest } from "./services/analysis.service";
import { uploadDocuments as uploadDocumentsToApi } from "./services/document.service";
import type {
  CitedFinding,
  DocumentAnalysis,
  SourceReference
} from "./types/analysis";
import type { DocumentRecord } from "./types/document";

interface PendingUpload {
  id: string;
  name: string;
  type: string;
  size: number;
}

interface UploadNotice {
  type: "success" | "warning" | "error";
  message: string;
}

const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["pdf", "txt", "csv"]);
const COPY_RESET_DELAY_MS = 1800;

const getDocumentType = (fileType: string): string => {
  const normalizedType = fileType.toLowerCase();
  if (normalizedType.includes("pdf")) return "PDF";
  if (normalizedType.includes("csv")) return "CSV";
  if (normalizedType.includes("plain")) return "TXT";
  return fileType;
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function SourceReferences({ sources }: { sources: SourceReference[] }) {
  if (sources.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <span
          key={`${source.id}-${source.filename}`}
          className="inline-flex max-w-full items-center rounded-md bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-600"
          title={source.id}
        >
          <span className="truncate">{source.filename}</span>
        </span>
      ))}
    </div>
  );
}

function FindingsSection({
  title,
  items,
  emptyMessage
}: {
  title: string;
  items: CitedFinding[];
  emptyMessage: string;
}) {
  return (
    <section>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h4>
      {items.length > 0 ? (
        <ul className="mt-2 space-y-3">
          {items.map((item, index) => (
            <li
              key={`${title}-${index}`}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
            >
              <p className="whitespace-pre-wrap text-xs leading-5 text-slate-700">
                {item.finding}
              </p>
              <SourceReferences sources={item.sources} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-400">{emptyMessage}</p>
      )}
    </section>
  );
}

function App() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<UploadNotice | null>(null);
  const [instructions, setInstructions] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<DocumentAnalysis | null>(
    null
  );
  const [analysisError, setAnalysisError] = useState("");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "error">("idle");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addFiles = async (selectedFiles: FileList | File[]) => {
    const incomingFiles = Array.from(selectedFiles);
    if (incomingFiles.length === 0) return;

    if (isUploading) {
      setUploadNotice({
        type: "warning",
        message: "Please wait for the current upload to finish."
      });
      return;
    }

    const acceptedFiles: File[] = [];
    const errors: string[] = [];
    let remainingSlots = MAX_FILES - documents.length - pendingUploads.length;

    for (const file of incomingFiles) {
      if (remainingSlots <= 0) {
        errors.push(`You can upload a maximum of ${MAX_FILES} files.`);
        break;
      }

      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ACCEPTED_TYPES.has(extension)) {
        errors.push(`${file.name}: unsupported format.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name}: exceeds the 10 MB file limit.`);
        continue;
      }

      acceptedFiles.push(file);
      remainingSlots -= 1;
    }

    if (acceptedFiles.length === 0) {
      setUploadNotice({
        type: "error",
        message: errors.join(" ") || "Select at least one supported file."
      });
      return;
    }

    setPendingUploads(
      acceptedFiles.map((file) => {
        const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
        return {
          id: crypto.randomUUID(),
          name: file.name,
          type: extension.toUpperCase(),
          size: file.size
        };
      })
    );
    setIsUploading(true);
    setUploadNotice(null);

    try {
      const uploadedDocuments = await uploadDocumentsToApi(acceptedFiles);
      setDocuments((currentDocuments) => [
        ...currentDocuments,
        ...uploadedDocuments
      ]);
      setAnalysisResult(null);
      setAnalysisError("");

      const successMessage = `${uploadedDocuments.length} ${
        uploadedDocuments.length === 1 ? "document" : "documents"
      } uploaded successfully.`;
      setUploadNotice({
        type: errors.length > 0 ? "warning" : "success",
        message: [successMessage, ...errors].join(" ")
      });
    } catch (error: unknown) {
      const message =
        error instanceof TypeError
          ? "Unable to connect to the backend. Check that it is running at http://localhost:5000."
          : error instanceof Error
            ? error.message
            : "An unexpected error occurred while uploading files.";
      setUploadNotice({
        type: "error",
        message: [message, ...errors].join(" ")
      });
    } finally {
      setPendingUploads([]);
      setIsUploading(false);
    }
  };

  const handleFileSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (selectedFiles.length > 0) void addFiles(selectedFiles);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void addFiles(event.dataTransfer.files);
  };

  const removeDocument = (id: string) => {
    setDocuments((currentDocuments) =>
      currentDocuments.filter((document) => document.id !== id)
    );
    setAnalysisResult(null);
    setAnalysisError("");
  };

  const handleAnalyze = async () => {
    if (documents.length === 0 || !instructions.trim() || isAnalyzing) return;

    setIsAnalyzing(true);
    setAnalysisError("");
    setAnalysisResult(null);

    try {
      const result = await analyzeDocumentsRequest(
        documents.map((document) => document.id),
        instructions.trim()
      );
      setAnalysisResult(result);
    } catch (error: unknown) {
      const message =
        error instanceof TypeError
          ? "Unable to connect to the backend. Check that it is running at http://localhost:5000."
          : error instanceof Error
            ? error.message
            : "An unexpected error occurred during analysis.";
      setAnalysisError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyResults = async () => {
    if (!analysisResult) return;

    const lines = [
      "OVERALL SUMMARY",
      analysisResult.summary,
      "",
      "INDIVIDUAL DOCUMENT ANALYSIS"
    ];

    for (const item of analysisResult.individualAnalysis) {
      lines.push(`${item.filename}: ${item.analysis}`);
      lines.push(`Sources: ${item.sources.map((source) => source.filename).join(", ")}`);
      lines.push("");
    }

    lines.push("CROSS-DOCUMENT COMPARISON");
    for (const item of analysisResult.comparison) {
      lines.push(`- ${item.finding}`);
      lines.push(`  Sources: ${item.sources.map((source) => source.filename).join(", ")}`);
    }

    lines.push("", "DISCREPANCIES");
    for (const item of analysisResult.discrepancies) {
      lines.push(`- ${item.issue}: ${item.details}`);
      lines.push(`  Sources: ${item.sources.map((source) => source.filename).join(", ")}`);
    }

    lines.push("", "MISSING INFORMATION");
    for (const item of analysisResult.missingInformation) {
      lines.push(`- ${item.finding}`);
      lines.push(`  Sources: ${item.sources.map((source) => source.filename).join(", ")}`);
    }

    lines.push("", "KEY-VALUE EXTRACTION");
    for (const item of analysisResult.keyValueExtraction) {
      lines.push(`- ${item.field}: ${item.value}`);
      lines.push(`  Source: ${item.source.filename}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }

    window.setTimeout(() => setCopyStatus("idle"), COPY_RESET_DELAY_MS);
  };

  const canAnalyze =
    documents.length > 0 && instructions.trim().length > 0 && !isAnalyzing;
  const workspaceFileCount = documents.length + pendingUploads.length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex min-h-[76px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-blue-600 text-white shadow-sm shadow-blue-600/20">
              <BrainCircuit aria-hidden="true" size={23} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-semibold tracking-tight text-slate-900 sm:text-base">
                Multi-Document Intelligence
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                AI-powered document analysis workbench
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
            <span className="size-2 rounded-full bg-emerald-500" />
            Local workspace
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <section className="mb-8 flex flex-col justify-between gap-5 sm:mb-9 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-700">
              <span className="size-1.5 rounded-full bg-blue-600" />
              Document workspace
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
              Your analysis workspace
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Bring your documents together and prepare a focused, source-aware
              analysis.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck aria-hidden="true" size={16} className="text-slate-400" />
            Documents are sent to your local backend
          </div>
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(400px,0.95fr)]">
          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="grid size-9 place-items-center rounded-xl bg-blue-50 text-blue-700">
                    <Upload aria-hidden="true" size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Document upload
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Add source files to your workspace
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium tabular-nums text-slate-600">
                  {workspaceFileCount} / {MAX_FILES}
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <div
                  onDragEnter={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={handleDrop}
                  className={`rounded-2xl border border-dashed px-5 py-8 text-center transition-colors sm:px-8 sm:py-10 ${
                    isDragging
                      ? "border-blue-400 bg-blue-50/80"
                      : "border-slate-300 bg-slate-50/70 hover:border-blue-300 hover:bg-blue-50/40"
                  }`}
                >
                  <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl border border-blue-100 bg-white text-blue-600 shadow-sm">
                    <Files aria-hidden="true" size={22} strokeWidth={1.8} />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    Drop your documents here
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    or browse files from your device
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading || workspaceFileCount >= MAX_FILES}
                    className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isUploading ? (
                      <LoaderCircle
                        aria-hidden="true"
                        size={14}
                        className="animate-spin"
                      />
                    ) : (
                      <Upload aria-hidden="true" size={14} />
                    )}
                    {isUploading ? "Uploading..." : "Browse files"}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.txt,.csv"
                    onChange={handleFileSelection}
                    disabled={isUploading || workspaceFileCount >= MAX_FILES}
                    className="sr-only"
                    aria-label="Choose PDF, TXT, or CSV files"
                  />
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <FileText aria-hidden="true" size={13} />
                      PDF, TXT, CSV
                    </span>
                    <span className="hidden size-1 rounded-full bg-slate-300 sm:block" />
                    <span>Up to 5 files</span>
                    <span className="hidden size-1 rounded-full bg-slate-300 sm:block" />
                    <span>10 MB per file</span>
                  </div>
                </div>

                {uploadNotice && (
                  <div
                    role="status"
                    className={`mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-3 text-xs leading-5 ${
                      uploadNotice.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : uploadNotice.type === "warning"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-rose-200 bg-rose-50 text-rose-800"
                    }`}
                  >
                    <Info
                      aria-hidden="true"
                      size={15}
                      className="mt-0.5 shrink-0"
                    />
                    <span>{uploadNotice.message}</span>
                    <button
                      type="button"
                      onClick={() => setUploadNotice(null)}
                      className="ml-auto rounded p-0.5 hover:bg-black/5"
                      aria-label="Dismiss upload message"
                    >
                      <X aria-hidden="true" size={14} />
                    </button>
                  </div>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="grid size-9 place-items-center rounded-xl bg-slate-100 text-slate-600">
                    <Files aria-hidden="true" size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Uploaded documents
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Review the files in this workspace
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {workspaceFileCount}{" "}
                  {workspaceFileCount === 1 ? "file" : "files"}
                </span>
              </div>

              {workspaceFileCount === 0 ? (
                <div className="px-5 py-10 text-center sm:py-12">
                  <div className="mx-auto mb-3 grid size-11 place-items-center rounded-2xl bg-slate-50 text-slate-400">
                    <Files aria-hidden="true" size={20} />
                  </div>
                  <p className="text-sm font-medium text-slate-700">
                    No documents added yet
                  </p>
                  <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-slate-500">
                    Files you add will appear here, ready to include in your
                    analysis.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {pendingUploads.map((pendingUpload) => {
                    const PendingIcon =
                      pendingUpload.type === "CSV"
                        ? FileSpreadsheet
                        : FileText;

                    return (
                      <li
                        key={pendingUpload.id}
                        className="flex items-center gap-3 px-5 py-4 sm:px-6"
                      >
                        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                          <PendingIcon aria-hidden="true" size={19} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-sm font-medium text-slate-800"
                            title={pendingUpload.name}
                          >
                            {pendingUpload.name}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {pendingUpload.type}
                            <span className="mx-1.5 text-slate-300">·</span>
                            {formatFileSize(pendingUpload.size)}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                          <LoaderCircle
                            aria-hidden="true"
                            size={12}
                            className="animate-spin"
                          />
                          Uploading
                        </span>
                      </li>
                    );
                  })}
                  {documents.map((document) => {
                    const fileType = getDocumentType(document.fileType);
                    const DocumentIcon =
                      fileType === "CSV" ? FileSpreadsheet : FileText;
                    const isProcessed = [
                      "PROCESSED",
                      "UPLOADED"
                    ].includes(document.status.toUpperCase());

                    return (
                      <li
                        key={document.id}
                        className="flex items-center gap-3 px-5 py-4 sm:px-6"
                      >
                        <div
                          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                            fileType === "CSV"
                              ? "bg-emerald-50 text-emerald-700"
                              : fileType === "PDF"
                                ? "bg-rose-50 text-rose-600"
                                : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          <DocumentIcon aria-hidden="true" size={19} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="truncate text-sm font-medium text-slate-800"
                            title={document.filename}
                          >
                            {document.filename}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {document.fileType}
                            <span className="mx-1.5 text-slate-300">·</span>
                            {formatFileSize(document.fileSize)}
                          </p>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                            isProcessed
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {isProcessed && (
                            <Check aria-hidden="true" size={12} />
                          )}
                          {document.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeDocument(document.id)}
                          className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                          aria-label={`Remove ${document.filename}`}
                        >
                          <Trash2 aria-hidden="true" size={16} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="space-y-6">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="grid size-9 place-items-center rounded-xl bg-violet-50 text-violet-700">
                  <Sparkles aria-hidden="true" size={17} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    AI analysis instructions
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tell the workbench what to look for
                  </p>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <label
                  htmlFor="analysis-instructions"
                  className="mb-2 block text-xs font-medium text-slate-700"
                >
                  Your instructions
                </label>
                <textarea
                  id="analysis-instructions"
                  value={instructions}
                  onChange={(event) => {
                    setInstructions(event.target.value);
                    setAnalysisResult(null);
                    setAnalysisError("");
                  }}
                  placeholder="Compare these documents, identify discrepancies, summarize key information, and highlight missing details."
                  rows={5}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10"
                />
                <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-slate-400">
                  <span>Be specific for more focused results.</span>
                  <span className="tabular-nums">{instructions.length} chars</span>
                </div>

                <button
                  type="button"
                  disabled={!canAnalyze}
                  onClick={() => void handleAnalyze()}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
                >
                  {isAnalyzing ? (
                    <LoaderCircle
                      aria-hidden="true"
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <Sparkles aria-hidden="true" size={17} />
                  )}
                  {isAnalyzing ? "Analyzing..." : "Analyze documents"}
                  {!isAnalyzing && (
                    <ArrowUpRight
                      aria-hidden="true"
                      size={15}
                      className="ml-1"
                    />
                  )}
                </button>

                {analysisError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-5 text-rose-800"
                  >
                    {analysisError}
                  </p>
                )}

                <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-[11px] leading-5 text-slate-500">
                  <ShieldCheck
                    aria-hidden="true"
                    size={15}
                    className="mt-0.5 shrink-0 text-slate-400"
                  />
                  <span>
                    Analysis will use only the documents you add to this
                    workspace.
                  </span>
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.025]">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <div className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                    <BrainCircuit aria-hidden="true" size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Analysis results
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Evidence-backed insights from your files
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {analysisResult && (
                    <button
                      type="button"
                      onClick={() => void handleCopyResults()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                      title="Copy all generated results"
                    >
                      {copyStatus === "copied" ? (
                        <Check aria-hidden="true" size={13} />
                      ) : (
                        <Copy aria-hidden="true" size={13} />
                      )}
                      {copyStatus === "copied"
                        ? "Copied"
                        : copyStatus === "error"
                          ? "Copy failed"
                          : "Copy"}
                    </button>
                  )}
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide ${
                      analysisResult
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 text-slate-500"
                    }`}
                  >
                    {analysisResult ? "Complete" : "Ready"}
                  </span>
                </div>
              </div>

              {analysisResult ? (
                <div className="max-h-[760px] space-y-6 overflow-y-auto p-5 sm:p-6">
                  <section className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-blue-800">
                      Overall summary
                    </h4>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                      {analysisResult.summary}
                    </p>
                  </section>

                  <section>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Individual document analysis
                    </h4>
                    <div className="mt-2 space-y-3">
                      {analysisResult.individualAnalysis.map((item) => (
                        <article
                          key={item.documentId}
                          className="rounded-xl border border-slate-100 p-3.5"
                        >
                          <h5 className="truncate text-xs font-semibold text-slate-800">
                            {item.filename}
                          </h5>
                          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                            {item.analysis}
                          </p>
                          <SourceReferences sources={item.sources} />
                        </article>
                      ))}
                    </div>
                  </section>

                  <FindingsSection
                    title="Cross-document comparison"
                    items={analysisResult.comparison}
                    emptyMessage="No comparison findings were returned."
                  />
                  <section>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Discrepancies
                    </h4>
                    {analysisResult.discrepancies.length > 0 ? (
                      <ul className="mt-2 space-y-3">
                        {analysisResult.discrepancies.map(
                          (discrepancy, index) => (
                            <li
                              key={`${discrepancy.issue}-${index}`}
                              className="rounded-xl border border-amber-100 bg-amber-50/50 p-3.5"
                            >
                              <h5 className="text-xs font-semibold text-slate-800">
                                {discrepancy.issue}
                              </h5>
                              <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                                {discrepancy.details}
                              </p>
                              <SourceReferences
                                sources={discrepancy.sources}
                              />
                            </li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-slate-400">
                        No supported discrepancies were found.
                      </p>
                    )}
                  </section>
                  <FindingsSection
                    title="Missing information"
                    items={analysisResult.missingInformation}
                    emptyMessage="No missing information was reported."
                  />

                  <section>
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Key-value extraction
                    </h4>
                    {analysisResult.keyValueExtraction.length > 0 ? (
                      <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-100">
                        {analysisResult.keyValueExtraction.map(
                          (extraction, index) => (
                            <li
                              key={`${extraction.field}-${index}`}
                              className="flex flex-col gap-1 p-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                            >
                              <div>
                                <p className="text-[11px] font-medium text-slate-500">
                                  {extraction.field}
                                </p>
                                <p className="mt-0.5 whitespace-pre-wrap text-xs font-medium text-slate-800">
                                  {extraction.value}
                                </p>
                              </div>
                              <SourceReferences sources={[extraction.source]} />
                            </li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-slate-400">
                        No key-value fields were extracted.
                      </p>
                    )}
                  </section>
                </div>
              ) : (
                <div className="px-5 py-10 text-center sm:px-8 sm:py-12">
                  <div className="relative mx-auto mb-5 grid size-[68px] place-items-center rounded-[22px] border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 text-blue-700">
                    <BrainCircuit
                      aria-hidden="true"
                      size={30}
                      strokeWidth={1.6}
                    />
                    <span className="absolute -right-1 -top-1 grid size-6 place-items-center rounded-full border-2 border-white bg-blue-600 text-white">
                      <Sparkles aria-hidden="true" size={11} />
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-800">
                    Your insights will appear here
                  </h4>
                  <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
                    Add documents, write instructions, and select Analyze
                    Documents to view summaries, comparisons, and findings.
                  </p>

                  <div className="mt-7 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5 text-left">
                    {["Summaries", "Discrepancies", "Key details"].map(
                      (item) => (
                        <div
                          key={item}
                          className="rounded-xl bg-slate-50 px-2.5 py-3 text-center"
                        >
                          <span className="mx-auto mb-2 grid size-5 place-items-center rounded-full bg-white text-slate-400 shadow-sm">
                            <Check aria-hidden="true" size={11} />
                          </span>
                          <span className="block text-[10px] font-medium text-slate-500 sm:text-[11px]">
                            {item}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>

        <footer className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-200/80 pt-5 text-[11px] text-slate-400 sm:flex-row">
          <span>Multi-Document Intelligence Workbench</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Uploads and analysis use the local backend
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;
