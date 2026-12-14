"use client";

import { useEffect, useRef, useState } from "react";

type GalleryImage = {
  id: string;
  url: string;
  altText: string | null;
};

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={direction === "left" ? "m14.5 5-7 7 7 7" : "m9.5 5 7 7-7 7"} />
    </svg>
  );
}

/**
 * Product gallery: a slider with buttons, thumbnails and swipe, plus a native
 * <dialog> lightbox. <dialog> gives the top layer, focus trap, Escape-to-close
 * and background inerting for free. Every slide is reachable by button, so the
 * swipe gesture is never the only way through the images.
 */
export function ProductGallery({
  images,
  productName
}: {
  images: GalleryImage[];
  productName: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchStart = useRef<number | null>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  const count = images.length;
  const current = images[active];

  function go(step: number) {
    if (count < 2) return;
    setActive((index) => (index + step + count) % count);
  }

  useEffect(() => {
    if (!open || count < 2) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setActive((index) => (index + 1) % count);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setActive((index) => (index - 1 + count) % count);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, count]);

  function openAt(index: number) {
    setActive(index);
    dialogRef.current?.showModal();
    setOpen(true);
  }

  function close() {
    dialogRef.current?.close();
  }

  function onTouchStart(event: React.TouchEvent) {
    touchStart.current = event.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(event: React.TouchEvent) {
    const start = touchStart.current;
    touchStart.current = null;
    if (start === null) return;
    const end = event.changedTouches[0]?.clientX ?? start;
    const distance = end - start;
    if (Math.abs(distance) > 40) go(distance < 0 ? 1 : -1);
  }

  return (
    <>
      <div
        className="relative"
        role="group"
        aria-roledescription="carousel"
        aria-label={`${productName} images`}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {current ? (
          <button
            type="button"
            onClick={() => openAt(active)}
            className="image-shell group relative block aspect-[3/4] w-full cursor-zoom-in overflow-hidden bg-surface"
            aria-label={`Open ${productName} image ${active + 1} of ${count}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={current.url}
              src={current.url}
              alt={current.altText ?? productName}
              loading={active === 0 ? "eager" : "lazy"}
              className="gallery-image h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
            />
          </button>
        ) : (
          <div className="image-shell relative aspect-[3/4] w-full overflow-hidden bg-surface">
            <span className="flex h-full items-center justify-center text-[13px] text-muted">
              Photography coming soon
            </span>
          </div>
        )}

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-raised/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-raised"
            >
              <Chevron direction="left" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next image"
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-raised/90 text-ink shadow-sm backdrop-blur transition-colors hover:bg-raised"
            >
              <Chevron direction="right" />
            </button>
            <p className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-ink/75 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-bg">
              {active + 1} / {count}
            </p>
          </>
        ) : null}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {count > 1 ? `Image ${active + 1} of ${count}` : ""}
      </p>

      {count > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show image ${index + 1} of ${count}`}
              aria-pressed={active === index}
              className={`overflow-hidden rounded-[8px] border-2 transition-opacity ${
                active === index
                  ? "border-action opacity-100"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.altText ?? productName}
                loading="lazy"
                className="aspect-[3/4] w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      <dialog
        ref={dialogRef}
        className="lightbox"
        aria-label={`${productName} images`}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        {open ? (
          <div className="lightbox-panel">
            <button
              type="button"
              onClick={close}
              aria-label="Close image"
              className="lightbox-button absolute right-3 top-3 z-10"
            >
              ✕
            </button>

            {count > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label="Previous image"
                  className="lightbox-button absolute left-3 top-1/2 z-10 -translate-y-1/2"
                >
                  <Chevron direction="left" />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Next image"
                  className="lightbox-button absolute right-3 top-1/2 z-10 -translate-y-1/2"
                >
                  <Chevron direction="right" />
                </button>
              </>
            ) : null}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current?.url}
              alt={current?.altText ?? productName}
              className="max-h-[82vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl md:max-w-[min(78vw,60rem)]"
            />

            {count > 1 ? (
              <p className="mt-3 text-center text-[12px] tabular-nums text-white/75">
                {active + 1} / {count}
              </p>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
