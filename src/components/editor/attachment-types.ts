// Mirrors the frozen contract in STORY_G. The same names are exported by @/lib/contracts once the backend lands.
export type Attachment = {
  id: string;
  name: string;
  size: number;
  uploadedById: string;
  uploadedByName: string;
  createdAt: string;
};

export const ATTACHMENT_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".txt", ".md", ".docx"] as const;
export const MAX_ATTACHMENTS = 10;
