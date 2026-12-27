export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** Scanned pages that can be read in one go. */
export const MAX_IMAGE_PAGES = 4;

export type UploadErrorCode =
  | "not-pdf"
  | "too-large"
  | "no-text"
  | "unreadable"
  | "too-long"
  | "too-many-requests"
  | "images-failed"
  | "network";

export const UPLOAD_ERRORS: Record<
  UploadErrorCode,
  { title: string; help: string }
> = {
  "not-pdf": {
    title: "Tệp này không phải PDF.",
    help: "Hãy chọn tệp có đuôi .pdf.",
  },
  "too-large": {
    title: "Tệp lớn hơn 5 MB.",
    help: "Hãy giảm dung lượng ảnh trong CV hoặc chọn tệp nhỏ hơn.",
  },
  "no-text": {
    title: "PDF này không có chữ để đọc.",
    help: "Có thể đây là bản scan hoặc ảnh chụp. Hãy xuất CV thành PDF từ Word, Google Docs hoặc Canva.",
  },
  unreadable: {
    title: "Không mở được PDF này.",
    help: "Tệp có thể bị hỏng hoặc có mật khẩu. Hãy xuất lại PDF rồi thử lại.",
  },
  "too-long": {
    title: "CV này quá dài.",
    help: "Ứng dụng đọc được tối đa khoảng 10 trang. Hãy chọn tệp ngắn hơn.",
  },
  "too-many-requests": {
    title: "Bạn đã phân tích quá nhiều lần.",
    help: "Hãy đợi khoảng một phút rồi thử lại.",
  },
  "images-failed": {
    title: "Gemini chưa đọc được trang ảnh.",
    help: "Gemini có thể đang quá tải. Hãy thử lại sau ít phút, hoặc xuất CV thành PDF từ Word, Google Docs hoặc Canva.",
  },
  network: {
    title: "Không phân tích được CV.",
    help: "Hãy kiểm tra kết nối mạng rồi thử lại.",
  },
};

export class UploadError extends Error {
  constructor(readonly code: UploadErrorCode) {
    super(code);
    this.name = "UploadError";
  }
}

/** Some pages are images, so the user must choose what to do with them. */
export class ScannedPagesError extends UploadError {
  constructor(
    /** Page numbers, counted from 1. */
    readonly pages: number[],
    /** False when no page has text, so there is nothing else to read. */
    readonly canSkip: boolean,
  ) {
    super("no-text");
    this.name = "ScannedPagesError";
  }
}

/** Checks what is known before reading the file. */
export function checkFile(file: {
  name: string;
  size: number;
}): UploadErrorCode | null {
  if (!file.name.toLowerCase().endsWith(".pdf")) return "not-pdf";
  if (file.size > MAX_FILE_BYTES) return "too-large";
  return null;
}

/** A renamed file keeps its content, so the first bytes must match too. */
export function hasPdfSignature(data: Uint8Array): boolean {
  // The PDF format allows other bytes before the signature.
  return new TextDecoder("latin1").decode(data.slice(0, 1024)).includes("%PDF-");
}

export function formatFileSize(bytes: number): string {
  const [value, unit] =
    bytes < 1024 * 1024
      ? [Math.max(1, Math.round(bytes / 1024)), "KB"]
      : [Math.round((bytes / 1024 / 1024) * 10) / 10, "MB"];
  return `${value.toLocaleString("vi-VN")} ${unit}`;
}
