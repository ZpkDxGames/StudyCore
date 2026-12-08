"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, Plus, Clock, ArrowDown, ArrowUp, CornerDownLeft, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { StudyCoreEnvelope } from "@/types";
import { announce, requestCreate } from "./action-events";
import { getLegacyNavItems } from "./navigation";

const normalize = (value: string) =>
  value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "");

const aliases: Readonly<Record<string, string>> = {
  "/": "início resumo hoje semana", "/legado": "início resumo hoje semana legado",
  "/disciplinas": "matérias cursos",
  "/atividades": "tarefas entregas trabalhos", "/avaliacoes": "provas notas",
  "/calendario": "agenda datas", "/estudos": "sessões horas estudo",
  "/desempenho": "progresso resultados", "/configuracoes": "preferências tema backup",
};

export function CommandPalette({ disabled, envelope, writable, onComplete }: { disabled: boolean; envelope?: StudyCoreEnvelope; writable?: boolean; onComplete?: (id: string) => void }) {
  const router = useRouter();
  const destination = useRef<string | null>(null);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const words = normalize(query).trim().split(/\s+/);
  const canCreate = writable && envelope?.subjects.some(subject => subject.status === "active");
  const actions = canCreate ? [
    { href: "assignment", label: "Nova atividade", description: "Adicionar uma entrega", icon: Plus },
    { href: "study", label: "Registrar estudo", description: "Anotar uma sessão", icon: Clock },
  ] : [];
  const assignments = writable && query.trim() ? (envelope?.assignments ?? []).filter(item => item.status === "pending").map(item => ({
    href: `complete/${item.id}`, label: `Concluir: ${item.title}`,
    description: envelope?.subjects.find(subject => subject.id === item.subjectId)?.name ?? "", icon: Check,
  })) : [];
  const results = [...actions, ...getLegacyNavItems(), ...assignments].filter((item) => {
    const haystack = normalize(`${item.label} ${item.description} ${aliases[item.href] ?? ""}`);
    return words.every((word) => haystack.includes(word));
  });
  const active = results[index];
  const selectedId = active ? `${listId}-${index}` : undefined;

  function changeOpen(next: boolean) {
    if (next) {
      destination.current = null;
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setQuery("");
      setIndex(0);
    }
    setOpen(next);
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!disabled && !open && !event.defaultPrevented && !event.isComposing &&
          (event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k" &&
          !document.querySelector('[aria-modal="true"], [data-state="open"][role="dialog"], [data-state="open"][role="alertdialog"]')) {
        event.preventDefault();
        changeOpen(true);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [disabled, open]);

  function choose(href: string) {
    setOpen(false);
    if (href === "study" || href === "assignment") destination.current = href;
    else if (href.startsWith("complete/")) {
      const id = href.slice("complete/".length);
      const item = envelope?.assignments.find(entry => entry.id === id);
      if (item && onComplete) {
        onComplete(id);
        announce(`Atividade concluída: ${item.title}.`);
      }
    } else {
      destination.current = href;
      router.push(href);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <div className="relative flex">
      <Dialog.Trigger asChild>
        <button type="button" disabled={disabled} aria-label="Buscar páginas e ações" aria-keyshortcuts="Meta+K Control+K"
          className="study-press inline-flex h-10 w-10 items-center justify-center gap-2 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] xl:w-auto xl:border xl:border-[var(--border-subtle)] xl:pr-[4.32rem] xl:pl-2.5">
          <Search className="size-4" aria-hidden="true" />
          <span className="hidden text-xs xl:inline">Buscar</span>
        </button>
      </Dialog.Trigger>
      <kbd aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[var(--border-subtle)] px-1 text-[10px] xl:inline">⌘/Ctrl K</kbd>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="study-overlay fixed inset-0 z-50 bg-black/55 backdrop-blur-[3px]" />
        <Dialog.Content
          onOpenAutoFocus={(event) => { event.preventDefault(); input.current?.focus(); }}
          onCloseAutoFocus={(event) => {
            if (destination.current) {
              event.preventDefault();
              const target = destination.current;
              destination.current = null;
              if (target === "study" || target === "assignment") {
                const origin = returnFocus.current === document.body ? document.querySelector<HTMLElement>('[aria-keyshortcuts="Meta+K Control+K"]') : returnFocus.current;
                requestCreate(target, origin);
              } else document.getElementById("main-content")?.focus();
              return;
            }
            if (returnFocus.current?.isConnected) {
              event.preventDefault();
              returnFocus.current.focus();
            }
          }}
          className="study-modal-motion fixed inset-x-3 top-[max(1rem,9vh)] z-50 mx-auto flex max-h-[80dvh] max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] shadow-[var(--shadow-modal)]"
        >
          <Dialog.Title className="sr-only">Busca rápida</Dialog.Title>
          <Dialog.Description className="sr-only">Encontre páginas, ações ou atividades pelo título. Use as setas e pressione Enter para abrir.</Dialog.Description>
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-3">
            <Search className="size-5 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
            <input ref={input} role="combobox" aria-label="Pesquisar páginas e ações" aria-expanded="true" aria-controls={listId}
              aria-autocomplete="list" aria-activedescendant={selectedId} value={query} placeholder="Buscar página, ação ou atividade…"
              className="min-w-0 flex-1 rounded px-1 py-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring)]"
              onChange={(event) => { setQuery(event.target.value); setIndex(0); }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || !results.length) return;
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  const next = (index + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length;
                  setIndex(next);
                  document.getElementById(`${listId}-${next}`)?.scrollIntoView?.({ block: "nearest" });
                } else if (event.key === "Enter" && active) {
                  event.preventDefault();
                  choose(active.href);
                }
              }}
            />
            <Dialog.Close aria-label="Fechar busca" className="grid size-10 shrink-0 place-items-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">
              <X className="size-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <ul id={listId} role="listbox" aria-label="Resultados da busca" className="min-h-0 overflow-y-auto p-2">
            {results.map(({ href, icon: Icon, label, description }, position) => (
              <li key={href} id={`${listId}-${position}`} role="option" aria-selected={position === index}
                onClick={() => choose(href)} onPointerMove={() => setIndex(position)}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 aria-selected:bg-[var(--accent-soft-bg)] aria-selected:text-[var(--accent-soft-text)]">
                <Icon className="size-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-[var(--text-muted)]">{description}</span></span>
                {position === index && <CornerDownLeft className="size-3.5 shrink-0" aria-hidden="true" />}
              </li>
            ))}
          </ul>
          {results.length === 0 && <p role="status" className="px-4 pb-4 text-sm text-[var(--text-secondary)]">Nenhum resultado encontrado. Tente “notas” ou “agenda”.</p>}
          <div aria-hidden="true" className="flex items-center gap-2 border-t border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
            <ArrowUp className="size-3" /><ArrowDown className="size-3" /> navegar <CornerDownLeft className="ml-2 size-3" /> abrir
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
