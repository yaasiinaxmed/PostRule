"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_MARK, MARKS, MARK_STORAGE_KEY, isMarkId, type MarkId } from "./marks";

const CHANGE_EVENT = "postrule:brand-mark";

function readMark(): MarkId {
  try {
    const stored = window.localStorage.getItem(MARK_STORAGE_KEY);
    return isMarkId(stored) ? stored : DEFAULT_MARK;
  } catch {
    return DEFAULT_MARK;
  }
}

function subscribe(onChange: () => void) {
  const handler = () => onChange();
  window.addEventListener("storage", handler);
  window.addEventListener(CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(CHANGE_EVENT, handler);
  };
}

export function useSelectedMark(): MarkId {
  return useSyncExternalStore(subscribe, readMark, () => DEFAULT_MARK);
}

export function selectMark(id: MarkId) {
  try {
    window.localStorage.setItem(MARK_STORAGE_KEY, id);
  } catch {
    // Storage can be unavailable (private mode); the selection then lasts for this render only.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function BrandMark({ size = 32 }: { size?: number }) {
  const id = useSelectedMark();
  const { Component } = MARKS[id];
  return <Component size={size} />;
}

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark size={size} />
      <span className="text-[19px] font-semibold tracking-tight text-ink-50">
        Post<span className="text-teal-400">Rule</span>
      </span>
    </span>
  );
}
