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
  const { state } = useStudyCore();
  const pathname = usePathname();
  const previous = useRef(pathname);

  const [request, setRequest] = useState<{ kind: CreateKind; origin: HTMLElement | null } | null>(null);
  const [notice, setNotice] = useState({ text: "", sequence: 0 });
  useEffect(() => {
    if (previous.current !== pathname) document.getElementById("main-content")?.focus();
    previous.current = pathname;
  }, [pathname]);
  useEffect(() => {
    function create(event: Event) {
      const detail = (event as CustomEvent<{ kind: CreateKind; origin: HTMLElement | null }>).detail;
      setRequest(detail);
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
    setRequest(null);
  }
  return <>
    <div role="status" aria-atomic="true" className="desk-notice"><span key={notice.sequence}>{notice.text && (state.lastActionError ?? notice.text)}</span></div>
    {request?.kind === "assignment" && <Assignments quickOrigin={request.origin} onQuickClose={close}/>}
    {request?.kind === "study" && <StudySessions quickOrigin={request.origin} onQuickClose={close}/>}
  </>;
}
