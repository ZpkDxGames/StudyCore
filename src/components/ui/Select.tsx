"use client";

import * as Primitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SelectProps {
  id: string;
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
  hasError?: boolean;
  className?: string;
  "aria-describedby"?: string;
}

export function Select({ id, value, onValueChange, children, hasError, className, "aria-describedby": describedBy }: SelectProps) {
  return (
    <Primitive.Root value={value} onValueChange={onValueChange}>
      <Primitive.Trigger id={id} aria-invalid={hasError || undefined} aria-describedby={describedBy}
        className={cn("study-control study-select-trigger flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm", className)}>
        <Primitive.Value placeholder="Selecione uma opção" />
        <Primitive.Icon><ChevronDown className="size-4 shrink-0" aria-hidden="true" /></Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content position="popper" align="start" sideOffset={6} collisionPadding={12} className="study-select-menu study-menu-motion z-[70]">
          <Primitive.ScrollUpButton className="grid h-6 place-items-center"><ChevronUp className="size-4" aria-hidden="true" /></Primitive.ScrollUpButton>
          <Primitive.Viewport className="p-1.5">{children}</Primitive.Viewport>
          <Primitive.ScrollDownButton className="grid h-6 place-items-center"><ChevronDown className="size-4" aria-hidden="true" /></Primitive.ScrollDownButton>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

export function SelectOption({ value, children }: { value: string; children: ReactNode }) {
  return (
    <Primitive.Item value={value} data-option-value={value}
      className="study-select-option relative flex min-h-10 select-none items-center gap-2 rounded-lg py-2 pr-2 pl-9 text-sm outline-none">
      <Primitive.ItemIndicator className="study-option-icon absolute left-2.5"><Check className="size-4" aria-hidden="true" /></Primitive.ItemIndicator>
      <Primitive.ItemText>{children}</Primitive.ItemText>
    </Primitive.Item>
  );
}
