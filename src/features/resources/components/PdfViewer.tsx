'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface PdfViewerProps {
  fileUrl: string;
  title: string;
  resourceId?: string;
  subjectCode?: string;
}

interface PdfPageProxy {
  getViewport: (params: { scale: number }) => { width: number; height: number };
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    transform?: number[];
  }) => { promise: Promise<void>; cancel?: () => void };
}

interface PdfDocumentProxy {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageProxy>;
  destroy?: () => Promise<void>;
}

const PDFJS_CDN =
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const PDFJS_WORKER_CDN =
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

export function PdfViewer({
  fileUrl,
  title,
  resourceId,
  subjectCode,
}: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pageWrapperRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const renderTasksRef = useRef<
    Map<number, { promise: Promise<void>; cancel?: () => void }>
  >(new Map());
  const renderedKeyRef = useRef<Map<number, string>>(new Map());
  const visiblePagesRef = useRef<Set<number>>(new Set([1]));
  const pageRatiosRef = useRef<Map<number, number>>(new Map());
  const baseWidthRef = useRef<number>(680);
  const pdfDocRef = useRef<PdfDocumentProxy | null>(null);
  const initialPageRestoredRef = useRef<boolean>(false);

  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageSize, setPageSize] = useState<{ width: number; height: number }>({
    width: 680,
    height: 920,
  });
  const [zoom, setZoom] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem('unipyq_reader_prefs');
        if (raw) {
          const parsed = JSON.parse(raw) as { defaultZoom?: number };
          if (
            typeof parsed.defaultZoom === 'number' &&
            parsed.defaultZoom >= 0.5 &&
            parsed.defaultZoom <= 3
          ) {
            return parsed.defaultZoom;
          }
        }
      } catch {
        // Ignore storage errors
      }
    }
    return 1;
  });
  const [nightMode, setNightMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem('unipyq_reader_prefs');
        if (raw) {
          const parsed = JSON.parse(raw) as { nightMode?: boolean };
          return Boolean(parsed.nightMode);
        }
      } catch {
        // Ignore storage errors
      }
    }
    return false;
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [fallbackMode, setFallbackMode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [pinchScale, setPinchScale] = useState<number>(1);
  const [pinchOrigin, setPinchOrigin] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });
  const pinchStateRef = useRef<{
    active: boolean;
    startDist: number;
    startZoom: number;
    scale: number;
    midX: number;
    midY: number;
  }>({ active: false, startDist: 0, startZoom: 1, scale: 1, midX: 0, midY: 0 });
  const lastTapRef = useRef<number>(0);

  const renderPageNumber = useCallback(
    async (pageNum: number, activeZoom: number) => {
      const doc = pdfDocRef.current;
      const canvas = canvasRefs.current.get(pageNum);
      const container = containerRef.current;
      if (!doc || !canvas || !container) return;

      const availableWidth = baseWidthRef.current;
      const renderKey = `${availableWidth}:${activeZoom}`;
      if (renderedKeyRef.current.get(pageNum) === renderKey) return;

      renderTasksRef.current.get(pageNum)?.cancel?.();

      try {
        const page = await doc.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = availableWidth / baseViewport.width;
        const finalScale = Math.max(0.4, Math.min(fitScale * activeZoom, 4));
        const viewport = page.getViewport({ scale: finalScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const task = page.render({
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        renderTasksRef.current.set(pageNum, task);
        await task.promise;
        renderedKeyRef.current.set(pageNum, renderKey);
      } catch {
        // Ignore canceled renders
      }
    },
    []
  );

  // Load PDF document via PDF.js
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFallbackMode(false);
    initialPageRestoredRef.current = false;
    renderedKeyRef.current.clear();

    async function loadPdf() {
      try {
        const pdfjs = (await import(
          /* webpackIgnore: true */ PDFJS_CDN
        )) as {
          GlobalWorkerOptions: { workerSrc: string };
          getDocument: (src: { url: string; withCredentials?: boolean }) => {
            promise: Promise<PdfDocumentProxy>;
          };
        };

        pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_CDN;
        const loadingTask = pdfjs.getDocument({
          url: fileUrl,
          withCredentials: false,
        });
        const doc = await loadingTask.promise;

        if (cancelled) {
          await doc.destroy?.();
          return;
        }

        pdfDocRef.current = doc;
        const firstPage = await doc.getPage(1);
        const baseVp = firstPage.getViewport({ scale: 1 });
        const containerWidth = containerRef.current
          ? Math.max(containerRef.current.clientWidth - 32, 280)
          : 680;
        baseWidthRef.current = containerWidth;
        const fit = containerWidth / baseVp.width;

        setPageSize({
          width: Math.floor(baseVp.width * fit),
          height: Math.floor(baseVp.height * fit),
        });
        setNumPages(doc.numPages);

        let initialPage = 1;
        if (resourceId && typeof window !== 'undefined') {
          try {
            const raw = window.localStorage.getItem('unipyq_recent_reads');
            if (raw) {
              const list = JSON.parse(raw) as { id: string; page: number }[];
              const match = list.find((item) => item.id === resourceId);
              if (
                match &&
                Number.isInteger(match.page) &&
                match.page >= 1 &&
                match.page <= doc.numPages
              ) {
                initialPage = match.page;
              }
            }
          } catch {
            // Ignore storage errors
          }
        }
        setPageNumber(initialPage);
        setLoading(false);
      } catch {
        if (!cancelled) {
          setFallbackMode(true);
          setLoading(false);
        }
      }
    }

    loadPdf();

    return () => {
      cancelled = true;
      renderTasksRef.current.forEach((task) => task.cancel?.());
      renderTasksRef.current.clear();
      pdfDocRef.current?.destroy?.().catch(() => {});
      pdfDocRef.current = null;
    };
  }, [fileUrl, resourceId]);

  // Update placeholder dimensions when zoom/fullscreen changes and re-render visible pages
  useEffect(() => {
    const doc = pdfDocRef.current;
    const container = containerRef.current;
    if (!doc || !container || loading || fallbackMode || numPages === 0) return;

    let cancelled = false;
    const containerWidth = Math.max(container.clientWidth - 32, 280);
    if (isFullscreen || baseWidthRef.current === 680) {
      baseWidthRef.current = containerWidth;
    }
    doc.getPage(1).then((firstPage) => {
      if (cancelled) return;
      const baseVp = firstPage.getViewport({ scale: 1 });
      const availableWidth = baseWidthRef.current;
      const fitScale = availableWidth / baseVp.width;
      const finalScale = Math.max(0.4, Math.min(fitScale * zoom, 4));
      const vp = firstPage.getViewport({ scale: finalScale });
      setPageSize({
        width: Math.floor(vp.width),
        height: Math.floor(vp.height),
      });
    });

    renderedKeyRef.current.clear();
    visiblePagesRef.current.forEach((p) => {
      void renderPageNumber(p, zoom);
    });

    return () => {
      cancelled = true;
    };
  }, [zoom, isFullscreen, loading, fallbackMode, numPages, renderPageNumber]);

  // Observe pages as user scrolls so nearby pages render lazily in sequence
  useEffect(() => {
    const container = containerRef.current;
    if (!container || loading || fallbackMode || numPages === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pageAttr = entry.target.getAttribute('data-page');
          const p = pageAttr ? Number(pageAttr) : NaN;
          if (!Number.isInteger(p)) continue;

          if (entry.isIntersecting) {
            visiblePagesRef.current.add(p);
            pageRatiosRef.current.set(p, entry.intersectionRatio);
            void renderPageNumber(p, zoom);
            if (p + 1 <= numPages) {
              visiblePagesRef.current.add(p + 1);
              void renderPageNumber(p + 1, zoom);
            }
          } else {
            visiblePagesRef.current.delete(p);
            pageRatiosRef.current.delete(p);
          }
        }

        let bestVisiblePage: number | null = null;
        let bestRatio = 0;
        pageRatiosRef.current.forEach((ratio, p) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestVisiblePage = p;
          }
        });

        if (bestVisiblePage !== null) {
          setPageNumber(bestVisiblePage);
        }
      },
      {
        root: container,
        rootMargin: '450px 0px',
        threshold: [0.05, 0.25, 0.5, 0.75],
      }
    );

    for (let p = 1; p <= numPages; p++) {
      const el = pageWrapperRefs.current.get(p);
      if (el) observer.observe(el);
    }

    // Restore last read page once after mount
    if (!initialPageRestoredRef.current && pageNumber > 1) {
      initialPageRestoredRef.current = true;
      const target = pageWrapperRefs.current.get(pageNumber);
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'start' });
        });
      }
    } else {
      initialPageRestoredRef.current = true;
    }

    return () => observer.disconnect();
  }, [loading, fallbackMode, numPages, zoom, renderPageNumber]);

  // Persist last read page & reader preferences
  useEffect(() => {
    if (!resourceId || numPages <= 0 || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem('unipyq_recent_reads');
      const existing = raw
        ? (JSON.parse(raw) as {
            id: string;
            title: string;
            subjectCode?: string;
            page: number;
            numPages: number;
            updatedAt: number;
          }[])
        : [];
      const next = [
        {
          id: resourceId,
          title,
          subjectCode,
          page: pageNumber,
          numPages,
          updatedAt: Date.now(),
        },
        ...existing.filter((item) => item.id !== resourceId),
      ].slice(0, 8);
      window.localStorage.setItem('unipyq_recent_reads', JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, [resourceId, title, subjectCode, pageNumber, numPages]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        'unipyq_reader_prefs',
        JSON.stringify({ defaultZoom: zoom, nightMode })
      );
    } catch {
      // Ignore storage errors
    }
  }, [zoom, nightMode]);

  // Prevent browser page-level pinch zoom when pinching inside the PDF viewport
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function preventBrowserPinch(e: TouchEvent) {
      if (e.touches.length === 2) {
        e.preventDefault();
      }
    }

    container.addEventListener('touchmove', preventBrowserPinch, {
      passive: false,
    });
    return () => {
      container.removeEventListener('touchmove', preventBrowserPinch);
    };
  }, [loading, fallbackMode]);

  function jumpToPage(targetPage: number) {
    const clamped = Math.max(1, Math.min(numPages, targetPage));
    setPageNumber(clamped);
    const el = pageWrapperRefs.current.get(clamped);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleZoomChange(nextZoom: number) {
    const container = containerRef.current;
    if (container && zoom > 0) {
      const ratio = nextZoom / zoom;
      const centerX = container.scrollLeft + container.clientWidth / 2;
      const centerY = container.scrollTop + container.clientHeight / 2;
      setZoom(nextZoom);
      requestAnimationFrame(() => {
        if (!containerRef.current) return;
        containerRef.current.scrollLeft = Math.max(
          0,
          centerX * ratio - containerRef.current.clientWidth / 2
        );
        containerRef.current.scrollTop = Math.max(
          0,
          centerY * ratio - containerRef.current.clientHeight / 2
        );
      });
    } else {
      setZoom(nextZoom);
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch' || zoom <= 1) return;
    const container = containerRef.current;
    if (!container) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: container.scrollLeft,
      scrollTop: container.scrollTop,
    };
    container.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const state = dragStateRef.current;
    const container = containerRef.current;
    if (!state.active || !container) return;
    container.scrollLeft = state.scrollLeft - (e.clientX - state.startX);
    container.scrollTop = state.scrollTop - (e.clientY - state.startY);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    containerRef.current?.releasePointerCapture(e.pointerId);
  }

  function getTouchDistance(t1: React.Touch, t2: React.Touch) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const container = containerRef.current;
      if (!t1 || !t2 || !container) return;
      const rect = container.getBoundingClientRect();
      const midX = (t1.clientX + t2.clientX) / 2 - rect.left;
      const midY = (t1.clientY + t2.clientY) / 2 - rect.top;
      pinchStateRef.current = {
        active: true,
        startDist: Math.max(1, getTouchDistance(t1, t2)),
        startZoom: zoom,
        scale: 1,
        midX,
        midY,
      };
      setPinchOrigin({
        x: container.scrollLeft + midX,
        y: container.scrollTop + midY,
      });
      setPinchScale(1);
    } else if (e.touches.length === 1) {
      const now = Date.now();
      const touch = e.touches[0];
      if (now - lastTapRef.current < 280 && touch && containerRef.current) {
        const nextZoom = zoom > 1.2 ? 1 : 2;
        const rect = containerRef.current.getBoundingClientRect();
        const tapX = containerRef.current.scrollLeft + (touch.clientX - rect.left);
        const tapY = containerRef.current.scrollTop + (touch.clientY - rect.top);
        const ratio = nextZoom / zoom;
        setZoom(nextZoom);
        requestAnimationFrame(() => {
          if (!containerRef.current) return;
          containerRef.current.scrollLeft = Math.max(
            0,
            tapX * ratio - (touch.clientX - rect.left)
          );
          containerRef.current.scrollTop = Math.max(
            0,
            tapY * ratio - (touch.clientY - rect.top)
          );
        });
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
    }
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (e.touches.length !== 2 || !pinchStateRef.current.active) return;
    const t1 = e.touches[0];
    const t2 = e.touches[1];
    if (!t1 || !t2) return;
    const dist = getTouchDistance(t1, t2);
    const rawScale = dist / pinchStateRef.current.startDist;
    const clampedZoom = Math.max(
      0.5,
      Math.min(3, pinchStateRef.current.startZoom * rawScale)
    );
    const visualScale = clampedZoom / pinchStateRef.current.startZoom;
    pinchStateRef.current.scale = visualScale;
    setPinchScale(visualScale);
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if (!pinchStateRef.current.active || e.touches.length >= 2) return;
    const { startZoom, scale, midX, midY } = pinchStateRef.current;
    pinchStateRef.current.active = false;
    setPinchScale(1);

    const nextZoom = Math.max(
      0.5,
      Math.min(3, Number((startZoom * scale).toFixed(2)))
    );
    if (Math.abs(nextZoom - zoom) < 0.02) return;

    const container = containerRef.current;
    if (container && zoom > 0) {
      const ratio = nextZoom / zoom;
      const contentX = container.scrollLeft + midX;
      const contentY = container.scrollTop + midY;
      setZoom(nextZoom);
      requestAnimationFrame(() => {
        if (!containerRef.current) return;
        containerRef.current.scrollLeft = Math.max(0, contentX * ratio - midX);
        containerRef.current.scrollTop = Math.max(0, contentY * ratio - midY);
      });
    } else {
      setZoom(nextZoom);
    }
  }

  if (fallbackMode) {
    return (
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
        <iframe
          src={`${fileUrl}#toolbar=1`}
          title={title}
          className="h-[75vh] w-full"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 ${
        isFullscreen ? 'fixed inset-0 z-50 h-[100dvh] rounded-none' : 'h-[78vh]'
      }`}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-white px-3 py-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => jumpToPage(pageNumber - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[80px] text-center font-medium text-neutral-700">
            {numPages > 0 ? `Page ${pageNumber} / ${numPages}` : 'Loading...'}
          </span>
          <button
            type="button"
            disabled={pageNumber >= numPages}
            onClick={() => jumpToPage(pageNumber + 1)}
            aria-label="Next page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={zoom <= 0.6}
            onClick={() =>
              handleZoomChange(Math.max(0.5, Number((zoom - 0.25).toFixed(2))))
            }
            aria-label="Zoom out"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[48px] text-center font-medium text-neutral-700">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            disabled={zoom >= 3}
            onClick={() =>
              handleZoomChange(Math.min(3, Number((zoom + 0.25).toFixed(2))))
            }
            aria-label="Zoom in"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomChange(1)}
            aria-label="Reset zoom"
            title="Fit to width"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-neutral-700 hover:bg-neutral-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Fit</span>
          </button>
          <button
            type="button"
            onClick={() => setNightMode((n) => !n)}
            aria-label={nightMode ? 'Switch to light reader' : 'Switch to night reader'}
            title={nightMode ? 'Light reader' : 'Night reader'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
              nightMode
                ? 'border-neutral-700 bg-neutral-900 text-amber-300'
                : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {nightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Continuous scrollable multi-page canvas viewport */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{ touchAction: 'pan-x pan-y' }}
        className={`relative min-h-0 flex-1 overflow-auto p-4 ${
          nightMode ? 'bg-neutral-900' : ''
        } ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
      >
        {loading ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-neutral-600">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            Loading PDF...
          </div>
        ) : (
          <div
            className="min-w-max space-y-4"
            style={
              pinchScale !== 1
                ? {
                    transform: `scale(${pinchScale})`,
                    transformOrigin: `${pinchOrigin.x}px ${pinchOrigin.y}px`,
                  }
                : undefined
            }
          >
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
              <div
                key={p}
                data-page={p}
                ref={(el) => {
                  if (el) pageWrapperRefs.current.set(p, el);
                  else pageWrapperRefs.current.delete(p);
                }}
                style={{
                  minWidth: `${pageSize.width}px`,
                  minHeight: `${pageSize.height}px`,
                }}
                className="mx-auto flex flex-col items-center justify-center rounded bg-white shadow-sm"
              >
                <canvas
                  ref={(el) => {
                    if (el) canvasRefs.current.set(p, el);
                    else canvasRefs.current.delete(p);
                  }}
                  className={`block rounded ${
                    nightMode ? 'brightness-90 contrast-110 invert hue-rotate-180' : ''
                  }`}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
