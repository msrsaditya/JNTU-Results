"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Search, X } from "lucide-react";
import type { ActiveStudent } from "@/lib/types";

type StudentPickerProps = {
  students: ActiveStudent[];
  onNavigate?: () => void;
  focusSignal?: number;
};

const MAX_VISIBLE = 8;

export default function StudentPicker({
  students,
  onNavigate,
  focusSignal = 0,
}: StudentPickerProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [listStyle, setListStyle] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const hintId = `${baseId}-hint`;

  useEffect(() => {
    setMounted(true);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    const scored = students
      .map((student) => {
        const roll = student.hallTicket.toLowerCase();
        const name = (student.fullName ?? "").toLowerCase();
        let score = -1;
        if (roll.startsWith(q)) score = 0;
        else if (name.startsWith(q)) score = 1;
        else if (roll.includes(q)) score = 2;
        else if (name.split(/\s+/).some((word) => word.startsWith(q)))
          score = 3;
        else if (name.includes(q)) score = 4;
        return { student, score };
      })
      .filter((entry) => entry.score >= 0);
    scored.sort(
      (a, b) =>
        a.score - b.score ||
        a.student.hallTicket.localeCompare(b.student.hallTicket),
    );
    return scored.map((entry) => entry.student);
  }, [query, students]);

  const visible = matches.slice(0, MAX_VISIBLE);
  const safeActiveIndex =
    visible.length === 0 ? -1 : Math.min(activeIndex, visible.length - 1);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const updatePosition = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const rect =
      input.closest(".picker-field")?.getBoundingClientRect() ??
      input.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      setOpen(false);
      return;
    }
    const width = Math.min(Math.max(rect.width, 344), window.innerWidth - 16);
    const left = Math.min(
      Math.max(8, rect.left),
      window.innerWidth - width - 8,
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 240 && rect.top > 260) {
      setListStyle({
        left,
        width,
        bottom: window.innerHeight - rect.top + 6,
      });
    } else {
      setListStyle({
        left,
        width,
        top: rect.bottom + 6,
      });
    }
  }, []);

  useEffect(() => {
    if (focusSignal <= 0) return;
    const input = inputRef.current;
    if (!input) return;
    const fieldRect =
      input.closest(".picker-field")?.getBoundingClientRect() ??
      input.getBoundingClientRect();
    if (fieldRect.width === 0 || fieldRect.height === 0) return;
    updatePosition();
    input.focus();
    setOpen(true);
  }, [focusSignal, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const activeOption = listRef.current?.querySelector<HTMLElement>(
      '[aria-selected="true"]',
    );
    activeOption?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [open, safeActiveIndex, query]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        rootRef.current?.contains(target) ||
        listRef.current?.contains(target)
      )
        return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        inputRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey)
        return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }
      const input = inputRef.current;
      if (!input) return;
      const rect = input.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (rect.right <= 0 || rect.left >= window.innerWidth) return;
      event.preventDefault();
      input.focus();
      setOpen(true);
    };
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  }, []);

  const selectStudent = (student: ActiveStudent) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    onNavigate?.();
    router.push(`/students/${encodeURIComponent(student.hallTicket)}`);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (visible.length > 0)
        setActiveIndex((safeActiveIndex + 1) % visible.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (visible.length > 0)
        setActiveIndex((safeActiveIndex - 1 + visible.length) % visible.length);
    } else if (event.key === "Enter") {
      if (open && safeActiveIndex >= 0 && visible[safeActiveIndex]) {
        event.preventDefault();
        selectStudent(visible[safeActiveIndex]);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  const listbox =
    open && mounted ? (
      <div
        ref={listRef}
        className="picker-list"
        style={listStyle}
        onMouseDown={(event) => event.preventDefault()}
      >
        <div className="picker-list-head">
          <span>{query.trim() ? "Matching records" : "Active students"}</span>
          <span className="tnum">
            {matches.length} {matches.length === 1 ? "result" : "results"}
          </span>
        </div>
        {visible.length > 0 ? (
          <>
            <ul
              className="picker-options"
              id={listboxId}
              role="listbox"
              aria-label="Student records"
            >
              {visible.map((student, index) => {
                const optionId = `${baseId}-option-${index}`;
                return (
                  <li key={student.hallTicket} role="presentation">
                    <button
                      type="button"
                      id={optionId}
                      role="option"
                      aria-selected={index === safeActiveIndex}
                      className="picker-option"
                      tabIndex={-1}
                      onClick={() => selectStudent(student)}
                      onMouseEnter={() => setActiveIndex(index)}
                    >
                      <span>
                        <span
                          className="picker-option-name"
                          style={{ display: "block" }}
                        >
                          {student.fullName ?? "Name not recorded"}
                        </span>
                        <span
                          className="picker-option-roll"
                          style={{ display: "block" }}
                        >
                          {student.hallTicket}
                        </span>
                      </span>
                      <Check
                        className="picker-option-mark"
                        size={15}
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
            {matches.length > MAX_VISIBLE ? (
              <div className="picker-more">
                Showing {visible.length} of {matches.length}. Keep typing to
                narrow the list.
              </div>
            ) : (
              <div className="picker-more" id={hintId}>
                Use ↑ ↓ to move, Enter to open the record.
              </div>
            )}
          </>
        ) : (
          <div
            className="picker-empty"
            id={listboxId}
            role="listbox"
            aria-label="Student records"
          >
            {query.trim()
              ? `No active student matches “${query.trim()}”. Check the roll number, or try part of a student's name.`
              : "No active student records are available to search."}
          </div>
        )}
      </div>
    ) : null;

  const activeOptionId =
    open && safeActiveIndex >= 0
      ? `${baseId}-option-${safeActiveIndex}`
      : undefined;

  return (
    <div className="picker" ref={rootRef}>
      <div className="picker-field">
        <Search size={15} strokeWidth={2} aria-hidden="true" />
        <input
          ref={inputRef}
          className="picker-input"
          type="text"
          value={query}
          placeholder="Search roll or name"
          role="combobox"
          aria-label="Search active student records"
          aria-expanded={open && mounted}
          aria-controls={open && mounted ? listboxId : undefined}
          aria-haspopup="listbox"
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => {
            setOpen(true);
            updatePosition();
          }}
          onKeyDown={handleKeyDown}
        />
        {query ? (
          <button
            type="button"
            className="picker-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
              setOpen(true);
            }}
          >
            <X size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        ) : (
          <kbd className="picker-kbd" aria-hidden="true">
            /
          </kbd>
        )}
      </div>
      {mounted && listbox ? createPortal(listbox, document.body) : null}
    </div>
  );
}
