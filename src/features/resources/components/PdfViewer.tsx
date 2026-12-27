'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Pin,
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
  const baseWidthRef = useRef<number>(680);
  const pdfDocRef = useRef<PdfDocumentProxy | null>(null);
  const initialPageRef = useRef<number>(1);
  const initialPageRestoredRef = useRef<boolean>(false);
  const zoomRef = useRef<number>(1);

  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [basePage, setBasePage] = useState<{ width: number; height: number }>({
    width: 680,
    height: 920,
  });
  const [pageDimensions, setPageDimensions] = useState<
    Record<number, { width: number; height: number }>
  >({});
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
  const [jumpInput, setJumpInput] = useState<string>('1');
  const [zoomInput, setZoomInput] = useState<string>('100');
  const [pinnedPages, setPinnedPages] = useState<number[]>(() => {
    if (!resourceId || typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('unipyq_pinned_pages');
      if (!raw) return [];
      const map = JSON.parse(raw) as Record<string, number[]>;
      return Array.isArray(map[resourceId]) ? map[resourceId] : [];
    } catch {
      return [];
    }
  });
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
  const pendingAnchorRef = useRef<{
    page: number;
    relX: number;
    relY: number;
    viewportX: number;
    viewportY: number;
  } | null>(null);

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
        setPageDimensions((prev) => {
          const existing = prev[pageNum];
          if (
            existing &&
            Math.abs(existing.width - baseViewport.width) < 1 &&
            Math.abs(existing.height - baseViewport.height) < 1
          ) {
            return prev;
          }
          return {
            ...prev,
            [pageNum]: {
              width: baseViewport.width,
              height: baseViewport.height,
            },
          };
        });
        const fitScale = availableWidth / baseViewport.width;
        const finalScale = Math.max(0.4, Math.min(fitScale * activeZoom, 4));
        const viewport = page.getViewport({ scale: finalScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);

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
        setBasePage({
          width: baseVp.width,
          height: baseVp.height,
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
        initialPageRef.current = initialPage;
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

  zoomRef.current = zoom;

  // Re-render visible pages when zoom/fullscreen changes
  useEffect(() => {
    const doc = pdfDocRef.current;
    const container = containerRef.current;
    if (!doc || !container || loading || fallbackMode || numPages === 0) return;

    const containerWidth = Math.max(container.clientWidth - 32, 280);
    if (isFullscreen || baseWidthRef.current === 680) {
      baseWidthRef.current = containerWidth;
    }

    renderedKeyRef.current.clear();
    visiblePagesRef.current.forEach((p) => {
      void renderPageNumber(p, zoom);
    });
  }, [zoom, isFullscreen, loading, fallbackMode, numPages, renderPageNumber]);

  // Restore last-read scroll position once after PDF loads
  useEffect(() => {
    if (loading || fallbackMode || numPages === 0 || initialPageRestoredRef.current) {
      return;
    }
    initialPageRestoredRef.current = true;
    const targetPage = initialPageRef.current;
    if (targetPage > 1) {
      const target = pageWrapperRefs.current.get(targetPage);
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'start' });
        });
      }
    }
  }, [loading, fallbackMode, numPages]);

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
            void renderPageNumber(p, zoomRef.current);
            if (p + 1 <= numPages) {
              visiblePagesRef.current.add(p + 1);
              void renderPageNumber(p + 1, zoomRef.current);
            }
          } else {
            visiblePagesRef.current.delete(p);
          }
        }
      },
      {
        root: container,
        rootMargin: '450px 0px',
        threshold: [0.01],
      }
    );

    for (let p = 1; p <= numPages; p++) {
      const el = pageWrapperRefs.current.get(p);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [loading, fallbackMode, numPages, renderPageNumber]);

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

  useEffect(() => {
    setZoomInput(String(Math.round(zoom * 100)));
  }, [zoom]);

  // Prevent browser page-level pinch zoom & support desktop trackpad pinch / Ctrl+wheel
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function preventBrowserPinch(e: TouchEvent) {
      if (e.touches.length === 2) {
        e.preventDefault();
      }
    }

    function handleWheelZoom(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();

      const factor = Math.exp(-e.deltaY * 0.005);
      const currentZoom = zoomRef.current;
      const nextZoom = Math.max(
        0.25,
        Math.min(4, Number((currentZoom * factor).toFixed(2)))
      );
      if (Math.abs(nextZoom - currentZoom) < 0.01) return;

      pendingAnchorRef.current = captureAnchor(e.clientX, e.clientY);
      setZoom(nextZoom);
    }

    container.addEventListener('touchmove', preventBrowserPinch, {
      passive: false,
    });
    container.addEventListener('wheel', handleWheelZoom, {
      passive: false,
    });
    return () => {
      container.removeEventListener('touchmove', preventBrowserPinch);
      container.removeEventListener('wheel', handleWheelZoom);
    };
  }, [loading, fallbackMode, numPages]);

  function handleContainerScroll() {
    const container = containerRef.current;
    if (!container || numPages <= 0) return;

    if (container.scrollTop <= 8) {
      setPageNumber((prev) => (prev === 1 ? prev : 1));
      return;
    }
    if (
      container.scrollTop + container.clientHeight >=
      container.scrollHeight - 24
    ) {
      setPageNumber((prev) => (prev === numPages ? prev : numPages));
      return;
    }

    const rect = container.getBoundingClientRect();
    const probeY = rect.top + rect.height * 0.5;

    let activePage = 1;
    let minDist = Infinity;
    for (let p = 1; p <= numPages; p++) {
      const el = pageWrapperRefs.current.get(p);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (probeY >= r.top && probeY <= r.bottom) {
        activePage = p;
        break;
      }
      const dist = Math.min(Math.abs(probeY - r.top), Math.abs(probeY - r.bottom));
      if (dist < minDist) {
        minDist = dist;
        activePage = p;
      }
    }
    setPageNumber((prev) => (prev === activePage ? prev : activePage));
  }

  function jumpToPage(targetPage: number) {
    const clamped = Math.max(1, Math.min(numPages, targetPage));
    setPageNumber(clamped);
    const el = pageWrapperRefs.current.get(clamped);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function captureAnchor(clientX: number, clientY: number) {
    const container = containerRef.current;
    if (!container) return null;
    const containerRect = container.getBoundingClientRect();
    const viewportX = clientX - containerRect.left;
    const viewportY = clientY - containerRect.top;

    let bestPage = 1;
    let bestDist = Infinity;
    for (let p = 1; p <= numPages; p++) {
      const el = pageWrapperRefs.current.get(p);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientY >= r.top && clientY <= r.bottom) {
        bestPage = p;
        break;
      }
      const dist = Math.min(Math.abs(clientY - r.top), Math.abs(clientY - r.bottom));
      if (dist < bestDist) {
        bestDist = dist;
        bestPage = p;
      }
    }

    const pageEl = pageWrapperRefs.current.get(bestPage);
    if (!pageEl) return null;
    const pageRect = pageEl.getBoundingClientRect();
    return {
      page: bestPage,
      relX: (clientX - pageRect.left) / Math.max(pageRect.width, 1),
      relY: (clientY - pageRect.top) / Math.max(pageRect.height, 1),
      viewportX,
      viewportY,
    };
  }

  useLayoutEffect(() => {
    const anchor = pendingAnchorRef.current;
    const container = containerRef.current;
    if (!anchor || !container) return;
    pendingAnchorRef.current = null;

    const pageEl = pageWrapperRefs.current.get(anchor.page);
    if (!pageEl) return;
    const containerRect = container.getBoundingClientRect();
    const pageRect = pageEl.getBoundingClientRect();

    const targetXInPage = anchor.relX * pageRect.width;
    const targetYInPage = anchor.relY * pageRect.height;
    const currentViewportX = pageRect.left - containerRect.left + targetXInPage;
    const currentViewportY = pageRect.top - containerRect.top + targetYInPage;

    container.scrollLeft = Math.max(
      0,
      container.scrollLeft + (currentViewportX - anchor.viewportX)
    );
    container.scrollTop = Math.max(
      0,
      container.scrollTop + (currentViewportY - anchor.viewportY)
    );
  }, [zoom]);

  useEffect(() => {
    setJumpInput(String(pageNumber));
  }, [pageNumber]);

  function togglePinPage(p: number) {
    if (!resourceId) return;
    setPinnedPages((prev) => {
      const next = prev.includes(p)
        ? prev.filter((item) => item !== p)
        : [...prev, p].sort((a, b) => a - b);
      try {
        const raw = window.localStorage.getItem('unipyq_pinned_pages');
        const map = raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
        map[resourceId] = next;
        window.localStorage.setItem('unipyq_pinned_pages', JSON.stringify(map));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function handleJumpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(jumpInput);
    if (Number.isInteger(n) && n >= 1 && n <= numPages) {
      jumpToPage(n);
    } else {
      setJumpInput(String(pageNumber));
    }
  }

  function handleZoomChange(nextZoom: number) {
    const container = containerRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      pendingAnchorRef.current = captureAnchor(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
    }
    setZoom(nextZoom);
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
        x: Math.max(0, container.scrollLeft + midX - 16),
        y: Math.max(0, container.scrollTop + midY - 16),
      });
      setPinchScale(1);
    } else if (e.touches.length === 1) {
      const now = Date.now();
      const touch = e.touches[0];
      if (now - lastTapRef.current < 280 && touch && containerRef.current) {
        const nextZoom = zoom > 1.2 ? 1 : 2;
        pendingAnchorRef.current = captureAnchor(touch.clientX, touch.clientY);
        setZoom(nextZoom);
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
    if (container) {
      const rect = container.getBoundingClientRect();
      pendingAnchorRef.current = captureAnchor(rect.left + midX, rect.top + midY);
    }
    setZoom(nextZoom);
  }

  const fitScale = baseWidthRef.current / Math.max(basePage.width, 1);
  const currentScale = Math.max(0.4, Math.min(fitScale * zoom, 4));
  const pageSize = {
    width: Math.floor(basePage.width * currentScale),
    height: Math.floor(basePage.height * currentScale),
  };

  if (fallbackMode) {
    return (
      <div className="unipyq-readonly-viewer overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
        <iframe
          title={title}
          src={`${fileUrl}${fileUrl.includes('#') ? '' : '#toolbar=0&navpanes=0'}`}
          className="h-[75vh] w-full"
        />
      </div>
    );
  }

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 's')) {
          e.preventDefault();
        }
      }}
      className={`unipyq-readonly-viewer flex select-none flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 ${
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
          {numPages > 0 ? (
            <form
              onSubmit={handleJumpSubmit}
              className="flex items-center gap-1 font-medium text-neutral-700"
            >
              <span className="hidden sm:inline">Page</span>
              <input
                type="number"
                min={1}
                max={numPages}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                onBlur={() => {
                  const n = Number(jumpInput);
                  if (Number.isInteger(n) && n >= 1 && n <= numPages && n !== pageNumber) {
                    jumpToPage(n);
                  } else {
                    setJumpInput(String(pageNumber));
                  }
                }}
                aria-label="Jump to page number"
                className="h-7 w-12 rounded border border-neutral-200 bg-neutral-50 px-1.5 text-center text-xs font-semibold text-neutral-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
              />
              <span className="text-neutral-500">/ {numPages}</span>
            </form>
          ) : (
            <span className="min-w-[80px] text-center font-medium text-neutral-700">
              Loading...
            </span>
          )}
          <button
            type="button"
            disabled={pageNumber >= numPages}
            onClick={() => jumpToPage(pageNumber + 1)}
            aria-label="Next page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {resourceId && numPages > 0 && (
            <button
              type="button"
              onClick={() => togglePinPage(pageNumber)}
              aria-label={pinnedPages.includes(pageNumber) ? 'Unpin page' : 'Pin page'}
              title={pinnedPages.includes(pageNumber) ? 'Unpin this page' : 'Pin this page'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                pinnedPages.includes(pageNumber)
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
              }`}
            >
              <Pin className={`h-3.5 w-3.5 ${pinnedPages.includes(pageNumber) ? 'fill-emerald-600' : ''}`} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={zoom <= 0.25}
            onClick={() =>
              handleZoomChange(Math.max(0.25, Number((zoom - 0.25).toFixed(2))))
            }
            aria-label="Zoom out"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const pct = Number(zoomInput);
              if (Number.isFinite(pct) && pct >= 25 && pct <= 400) {
                handleZoomChange(Number((pct / 100).toFixed(2)));
              } else {
                setZoomInput(String(Math.round(zoom * 100)));
              }
            }}
            className="flex items-center gap-0.5 text-neutral-700"
          >
            <input
              type="number"
              min={25}
              max={400}
              value={zoomInput}
              onChange={(e) => setZoomInput(e.target.value)}
              onBlur={() => {
                const pct = Number(zoomInput);
                if (Number.isFinite(pct) && pct >= 25 && pct <= 400) {
                  const target = Number((pct / 100).toFixed(2));
                  if (Math.abs(target - zoom) >= 0.01) handleZoomChange(target);
                } else {
                  setZoomInput(String(Math.round(zoom * 100)));
                }
              }}
              aria-label="Custom zoom percentage"
              className="h-7 w-12 rounded border border-neutral-200 bg-neutral-50 px-1 text-center text-xs font-medium text-neutral-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
            <span className="text-xs text-neutral-500">%</span>
          </form>
          <button
            type="button"
            disabled={zoom >= 4}
            onClick={() =>
              handleZoomChange(Math.min(4, Number((zoom + 0.25).toFixed(2))))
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

      {pinnedPages.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px]">
          <span className="font-medium text-neutral-500">Pinned pages:</span>
          {pinnedPages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => jumpToPage(p)}
              className={`rounded-md px-2 py-0.5 font-medium transition ${
                pageNumber === p
                  ? 'bg-emerald-700 text-white'
                  : 'border border-neutral-200 bg-white text-neutral-700 hover:border-emerald-500'
              }`}
            >
              p.{p}
            </button>
          ))}
        </div>
      )}

      {/* Continuous scrollable multi-page canvas viewport */}
      <div
        ref={containerRef}
        onScroll={handleContainerScroll}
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
            {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => {
              const dims = pageDimensions[p] ?? basePage;
              const pFitScale = baseWidthRef.current / Math.max(dims.width, 1);
              const pScale = Math.max(0.4, Math.min(pFitScale * zoom, 4));
              const pWidth = Math.floor(dims.width * pScale);
              const pHeight = Math.floor(dims.height * pScale);
              return (
                <div
                  key={p}
                  data-page={p}
                  ref={(el) => {
                    if (el) pageWrapperRefs.current.set(p, el);
                    else pageWrapperRefs.current.delete(p);
                  }}
                  style={{
                    width: `${pWidth}px`,
                    height: `${pHeight}px`,
                  }}
                  className="mx-auto overflow-hidden rounded bg-white shadow-sm"
                >
                  <canvas
                    ref={(el) => {
                      if (el) canvasRefs.current.set(p, el);
                      else canvasRefs.current.delete(p);
                    }}
                    className={`block h-full w-full rounded ${
                      nightMode ? 'brightness-90 contrast-110 invert hue-rotate-180' : ''
                    }`}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
