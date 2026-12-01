"use client";

import { requestCreate, type CreateKind } from "./action-events";
import dynamic from "next/dynamic";
import { Clock, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui";
import { useStudyCore } from "@/state";

const Assignments = dynamic(() => import("@/features/assignments/AssignmentsView").then(module => module.AssignmentsView));
const StudySessions = dynamic(() => import("@/features/study-sessions/StudySessionsView").then(module => module.StudySessionsView));
export function QuickCreate({ kind }: { kind: CreateKind }) {
  const { state } = useStudyCore();
  const enabled = state.status !== "corrupted" && state.envelope.subjects.some(subject => subject.status === "active");
  return <Button variant={kind === "assignment" ? "primary" : "outline"} disabled={!enabled}
    onClick={event => requestCreate(kind, event.currentTarget)}>
    {kind === "assignment" ? <Plus aria-hidden="true" size={16}/> : <Clock aria-hidden="true" size={16}/>}
    {kind === "assignment" ? "Nova atividade" : "Registrar estudo"}
  </Button>;
}

export function ActionHost() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  const origin = useRef<HTMLElement | null>(null);
  const [kind, setKind] = useState<CreateKind | null>(null);
  const [notice, setNotice] = useState({ text: "", sequence: 0 });
  useEffect(() => {
    if (previous.current !== pathname) document.getElementById("main-content")?.focus();
    previous.current = pathname;
  }, [pathname]);
  useEffect(() => {
    function create(event: Event) {
      const detail = (event as CustomEvent<{ kind: CreateKind; origin: HTMLElement | null }>).detail;
      origin.current = detail.origin;
      setKind(detail.kind);
    }
    function report(event: Event) {
      const text = (event as CustomEvent<string>).detail;
      setNotice(value => ({ text, sequence: value.sequence + 1 }));
    }
    window.addEventListener("studycore:create", create);
    window.addEventListener("studycore:announce", report);
    return () => {
      window.removeEventListener("studycore:create", create);
      window.removeEventListener("studycore:announce", report);
    };
  }, []);
  function close() {
    setKind(null);
    requestAnimationFrame(() => (origin.current?.isConnected ? origin.current : document.getElementById("main-content"))?.focus());
  }
  return <>
    <div role="status" aria-atomic="true" className="desk-notice"><span key={notice.sequence}>{notice.text}</span></div>
    {kind === "assignment" && <Assignments onQuickClose={close}/>}
    {kind === "study" && <StudySessions onQuickClose={close}/>}
  </>;
}
