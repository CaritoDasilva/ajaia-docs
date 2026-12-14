// Save queue for one document: one request at a time, always on top of the latest version.
import type { DocumentDetail } from "@/lib/contracts";
import { api } from "@/components/api-client";

export type Patch = Partial<Pick<DocumentDetail, "title" | "content">>;

export class Autosaver {
  private version: number;
  private pending: Patch | null = null;
  private saving = false;

  constructor(private readonly id: string, detail: DocumentDetail) {
    this.version = detail.version;
  }

  change(patch: Patch) {
    this.pending = { ...this.pending, ...patch };
  }

  async flush(): Promise<void> {
    if (this.saving || !this.pending) return;
    const batch = this.pending;
    this.pending = null;
    this.saving = true;
    try {
      const saved = await api<DocumentDetail>(`/api/documents/${encodeURIComponent(this.id)}`, {
        method: "PATCH",
        body: JSON.stringify({ version: this.version, ...batch }),
      });
      this.version = saved.version;
    } catch {
      this.pending = { ...batch, ...(this.pending as Patch | null) };
      return;
    } finally {
      this.saving = false;
    }
    await this.flush();
  }
}
