"use client";

import { useEffect, useRef, useState } from "react";

type GalleryImage = {
  id: string;
  url: string;
  altText: string | null;
};

/**
 * Product gallery with a native modal lightbox. <dialog> gives us the top
 * layer, focus trap, Escape-to-close and background inerting for free.
 */
export function ProductGallery({
  images,
  productName
}: {
  images: GalleryImage[];
  productName: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (images.length < 2) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setActive((index) => (index + 1) % images.length);
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setActive((index) => (index - 1 + images.length) % images.length);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, images.length]);

  function openAt(index: number) {
    setActive(index);
    dialogRef.current?.showModal();
    setOpen(true);
  }

  function close() {
    dialogRef.current?.close();
  }

  const current = images[active];

  return (
    <>
      {current ? (
        <button
          type="button"
          onClick={() => openAt(active)}
          className="image-shell group relative block aspect-[3/4] w-full cursor-zoom-in overflow-hidden border border-line bg-[var(--surface)]"
          aria-label={`Open ${productName} image ${active + 1} of ${images.length}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={current.url}
            src={current.url}
            alt={current.altText ?? productName}
            className="gallery-image h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          />
        </button>
      ) : (
        <div className="image-shell relative aspect-[3/4] w-full overflow-hidden border border-line bg-[var(--surface)]">
          <span className="flex h-full items-center justify-center text-[10px] uppercase tracking-[0.22em] text-[var(--muted)]">
            Photography coming soon
          </span>
        </div>
      )}

      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-pressed={active === index}
              className={`overflow-hidden border transition-opacity ${
                active === index
                  ? "border-[var(--foreground)] opacity-100"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.altText ?? productName}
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

            {images.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setActive((active - 1 + images.length) % images.length)}
                  aria-label="Previous image"
                  className="lightbox-button absolute left-3 top-1/2 z-10 -translate-y-1/2"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setActive((active + 1) % images.length)}
                  aria-label="Next image"
                  className="lightbox-button absolute right-3 top-1/2 z-10 -translate-y-1/2"
                >
                  ›
                </button>
              </>
            ) : null}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current?.url}
              alt={current?.altText ?? productName}
              className="max-h-[82vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl md:max-w-[min(78vw,60rem)]"
            />

            {images.length > 1 ? (
              <p className="mt-3 text-center text-[11px] uppercase tracking-[0.16em] text-white/70">
                {active + 1} / {images.length}
              </p>
            ) : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
