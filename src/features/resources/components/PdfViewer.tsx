'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface PdfViewerProps {
  fileUrl: string;
  title: string;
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

export function PdfViewer({ fileUrl, title }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PdfDocumentProxy | null>(null);

  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [rendering, setRendering] = useState<boolean>(false);
  const [fallbackMode, setFallbackMode] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });

  // Load PDF document via PDF.js
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFallbackMode(false);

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
        setNumPages(doc.numPages);
        setPageNumber(1);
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
      pdfDocRef.current?.destroy?.().catch(() => {});
      pdfDocRef.current = null;
    };
  }, [fileUrl]);

  // Render active page at current zoom & devicePixelRatio
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!doc || !canvas || !container || loading || fallbackMode) return;

    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel?: () => void } | null =
      null;

    async function renderPage() {
      if (!doc || !canvas || !container) return;
      setRendering(true);
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(container.clientWidth - 32, 280);
        const fitScale = availableWidth / baseViewport.width;
        const finalScale = Math.max(0.4, Math.min(fitScale * zoom, 4));

        const viewport = page.getViewport({ scale: finalScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        await renderTask.promise;
      } catch {
        // Ignore canceled renders
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
    };
  }, [pageNumber, zoom, loading, fallbackMode, isFullscreen]);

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
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : ''
      }`}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-white px-3 py-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={pageNumber <= 1}
            onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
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
            onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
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

      {/* Scrollable / pan-friendly canvas viewport */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto p-4 ${
          zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
        } ${isFullscreen ? 'h-full' : 'h-[78vh]'}`}
      >
        {loading ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-neutral-600">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            Loading PDF...
          </div>
        ) : (
          <div className="min-w-max">
            <canvas
              ref={canvasRef}
              className="mx-auto block rounded bg-white shadow-sm"
            />
            {rendering && (
              <p className="mt-2 text-center text-xs text-neutral-500">
                Rendering...
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
