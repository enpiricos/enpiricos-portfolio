import type { ComponentType, ReactNode } from "react";

/** Reuse the existing accessible controls without a runtime import of admin. */
export type AdminUi = {
  Field: ComponentType<{ name: string; label: string; children: ReactNode }>;
  Modal: ComponentType<{ title: string; close: () => void; children: ReactNode; busy?: boolean }>;
  ImageUpload: ComponentType<{ label: string; url?: string; onUpload: (file: File) => void; onRemove: () => void }>;
};
