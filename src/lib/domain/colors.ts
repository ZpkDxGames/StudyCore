export interface SubjectColorOption {
  value: string;
  label: string;
}

export const DEFAULT_SUBJECT_COLOR = "#4F46E5" as const;

export const SUBJECT_COLOR_PALETTE: readonly SubjectColorOption[] = [
  { value: "#4F46E5", label: "Índigo" },
  { value: "#0EA5E9", label: "Azul" },
  { value: "#10B981", label: "Esmeralda" },
  { value: "#F59E0B", label: "Âmbar" },
  { value: "#EC4899", label: "Rosa" },
  { value: "#8B5CF6", label: "Violeta" },
  { value: "#14B8A6", label: "Turquesa" },
  { value: "#64748B", label: "Grafite" },
] as const;
