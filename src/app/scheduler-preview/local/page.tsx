import type { Metadata } from "next";
import { getLegacyHomeHref } from "@/features/scheduler-preview/idb-preview/guard";
import { IdbSchedulerPreviewApp } from "@/features/scheduler-preview/idb-preview/IdbSchedulerPreviewApp";

export const metadata: Metadata = {
  title: "Planejar (Prévia Local IndexedDB) | StudyCore",
  description:
    "Prévia isolada local-only do StudyCore 5.0 com IndexedDB em transação única e importação/exportação de backups v1 e 5.0.",
};

export default function LocalIndexedDbSchedulerPreviewPage() {
  return <IdbSchedulerPreviewApp legacyHomeHref={getLegacyHomeHref()} />;
}
