"use client";
// Contract stub. Story C replaces the body and keeps the props.
import type { User } from "@/lib/contracts";

export type ShareDialogProps = {
  documentId: string;
  users: User[]; // every user except the owner
  sharedWith: User[];
  onChange: () => void; // called after access was granted or removed
};

export function ShareDialog(_props: ShareDialogProps) {
  return null;
}
