"use client";

export class ApiClientError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = typeof init.body === "string" ? { "Content-Type": "application/json" } : undefined;
  const response = await fetch(url, { headers, ...init }).catch(() => {
    throw new ApiClientError(0, "network", "No connection. Check your network and try again.");
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiClientError(response.status, body?.error?.code ?? "unknown", body?.error?.message ?? "Something went wrong");
  }
  return body as T;
}
