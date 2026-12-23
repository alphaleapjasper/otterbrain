"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, RotateCw, Square, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { prepareImage, rotateImage, ImageError } from "@/lib/image";
import type { ChatImage } from "@/lib/tutor/types";
import { DURATION, LAYOUT, PRESS_SCALE, tween } from "@/lib/motion";
import { Prop } from "../ui/prop";

interface ComposerProps {
  streaming: boolean;
  onSend: (text: string, image?: ChatImage) => void;
  onStop: () => void;
  /** Lets suggestion chips fill the field. */
  prefill?: { text: string; nonce: number } | null;
}

export function Composer({ streaming, onSend, onStop, prefill }: ComposerProps) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<ChatImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  // Adopt a new suggestion during render (no effect cascade), then focus the field.
  const [seenNonce, setSeenNonce] = useState(prefill?.nonce);
  if (prefill && prefill.nonce !== seenNonce) {
    setSeenNonce(prefill.nonce);
    setText(prefill.text);
  }
  useEffect(() => {
    if (prefill) areaRef.current?.focus();
  }, [prefill]);

  const canSend = !streaming && !busy && (text.trim().length > 0 || image !== null);

  const submit = useCallback(
    (e?: FormEvent) => {
      e?.preventDefault();
      if (!canSend) return;
      onSend(text, image ?? undefined);
      setText("");
      setImage(null);
    },
    [canSend, onSend, text, image],
  );

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (e.key === "Enter" && !e.shiftKey && !coarse && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setPhotoError(null);
    try {
      setImage(await prepareImage(file));
    } catch (err) {
      setPhotoError(err instanceof ImageError ? err.message : "We couldn't use that picture.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const rotate = async () => {
    if (!image) return;
    setBusy(true);
    try {
      setImage(await rotateImage(image, 1));
    } catch {
      setPhotoError("We couldn't rotate that picture.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-[28px] bg-card shadow-float ring-[1.5px] ring-hair-strong transition-shadow focus-within:ring-[2.5px] focus-within:ring-sky">
      <AnimatePresence initial={false}>
        {(image || photoError) && (
          <motion.div
            key="attach"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={tween(DURATION.base)}
            className="flex items-end gap-3 px-3 pt-3"
          >
            {image && (
              <>
                <motion.img
                  layoutId={`photo-${image.id}`}
                  transition={LAYOUT}
                  src={image.src}
                  alt="Photo to send"
                  className="h-16 w-auto max-w-28 rounded-[14px] object-cover"
                />
                <div className="flex gap-1">
                  <IconButton label="Rotate photo" onClick={rotate} disabled={busy}>
                    <RotateCw className="size-4" strokeWidth={2.5} />
                  </IconButton>
                  <IconButton label="Remove photo" onClick={() => setImage(null)}>
                    <X className="size-4" strokeWidth={2.5} />
                  </IconButton>
                </div>
              </>
            )}
            {photoError && !image && <p className="text-[14px] text-bad-text">{photoError}</p>}
          </motion.div>
        )}
      </AnimatePresence>

      <label htmlFor="ask" className="sr-only">
        Your question
      </label>
      <textarea
        id="ask"
        ref={areaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        maxLength={2000}
        placeholder={image ? "Add a note, or just send the photo" : "Ask about any question"}
        className="block max-h-48 min-h-12 w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-[17px] leading-6 text-ink outline-none [field-sizing:content] placeholder:text-ink-3 focus-visible:outline-none"
      />

      <div className="flex items-center justify-between px-2 pb-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          aria-label="Photo of a question"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <motion.button
          type="button"
          whileTap={{ scale: PRESS_SCALE }}
          onClick={() => fileRef.current?.click()}
          disabled={busy || streaming}
          className="flex h-12 items-center gap-2 rounded-full bg-raised pr-4 pl-2 font-display text-[16px] font-bold transition-colors hover:bg-sky-soft disabled:opacity-50"
        >
          <Prop name="camera" className="size-8" />
          Snap a photo
        </motion.button>

        {streaming ? (
          <motion.button
            type="button"
            whileTap={{ scale: PRESS_SCALE }}
            onClick={onStop}
            aria-label="Stop answer"
            className="btn-3d is-bad size-12 !rounded-full"
          >
            <Square className="size-3.5 fill-current" strokeWidth={0} />
          </motion.button>
        ) : (
          <motion.button
            type="submit"
            whileTap={canSend ? { scale: PRESS_SCALE } : undefined}
            disabled={!canSend}
            aria-label="Send"
            className="btn-3d size-12 !rounded-full"
          >
            <ArrowUp className="size-6" strokeWidth={2.75} />
          </motion.button>
        )}
      </div>
    </form>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      whileTap={{ scale: PRESS_SCALE }}
      onClick={onClick}
      disabled={disabled}
      className="flex size-10 items-center justify-center rounded-full bg-raised text-ink-2 transition-colors hover:bg-raised hover:text-ink disabled:opacity-50"
    >
      {children}
    </motion.button>
  );
}
