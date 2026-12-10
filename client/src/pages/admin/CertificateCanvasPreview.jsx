import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const CSS_FONT_MAP = {
  timesBold: { fontFamily: '"Times New Roman", Times, Georgia, serif', fontWeight: 700 },
  times: { fontFamily: '"Times New Roman", Times, Georgia, serif', fontWeight: 400 },
  helveticaBold: { fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 700 },
  helvetica: { fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 400 },
  courierBold: { fontFamily: '"Courier New", Courier, monospace', fontWeight: 700 },
};

const FIELD_KEYS = [
  { key: 'studentName', tag: '[PARTICIPANT NAME]' },
  { key: 'college', tag: '[COLLEGE NAME]' },
  { key: 'eventName', tag: '[EVENT NAME]' },
];

export default function CertificateCanvasPreview({
  pdfBlob,
  pageWidth = 841.89,
  pageHeight = 595.28,
  fields,
  activeFieldKey,
  onSelectField,
  onMoveField,
  previewValues,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(720);
  const [renderError, setRenderError] = useState('');
  const [rendering, setRendering] = useState(false);

  // Track responsive container width for 1:1 point-to-pixel font scaling
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width;
      if (w && w > 0) setContainerWidth(w);
    });
    ro.observe(el);
    setContainerWidth(el.clientWidth || 720);
    return () => ro.disconnect();
  }, []);

  // Render Page 1 of the uploaded PDF using pdfjs-dist onto high-DPI canvas
  useEffect(() => {
    if (!pdfBlob) return;
    let cancelled = false;
    let loadingTask;

    async function draw() {
      setRendering(true);
      setRenderError('');
      try {
        const buffer = await pdfBlob.arrayBuffer();
        loadingTask = pdfjsLib.getDocument({ data: buffer });
        const doc = await loadingTask.promise;
        if (cancelled) return;
        const page = await doc.getPage(1);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const renderScale = Math.max(1.6, (1000 / baseViewport.width) * dpr);
        const viewport = page.getViewport({ scale: renderScale });

        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        await page.render({ canvasContext: ctx, viewport }).promise;
        await doc.destroy();
      } catch (err) {
        if (!cancelled) setRenderError(err?.message || 'Unable to render PDF preview.');
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    draw();
    return () => {
      cancelled = true;
      if (loadingTask && typeof loadingTask.destroy === 'function') {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [pdfBlob]);

  // Pointer drag handling for interactive field placement
  useEffect(() => {
    function onPointerMove(e) {
      const drag = dragRef.current;
      const box = containerRef.current;
      if (!drag || !box) return;
      const rect = box.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
      const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;
      const nextX = Math.max(0, Math.min(95, Number((drag.startXPct + dxPct).toFixed(1))));
      const nextY = Math.max(3, Math.min(96, Number((drag.startYPct + dyPct).toFixed(1))));
      onMoveField(drag.key, { xPct: nextX, yPct: nextY });
    }
    function onPointerUp() {
      dragRef.current = null;
    }
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [onMoveField]);

  const pointScale = containerWidth / (pageWidth || 841.89);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mutedgrey">
        <span>Drag any text block directly on the certificate canvas or fine-tune values on the right.</span>
        <span className="font-mono text-[11px] text-cyan">
          {Math.round(pageWidth)} × {Math.round(pageHeight)} pt
        </span>
      </div>

      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-2xl border border-cyan/30 bg-white shadow-[0_0_32px_rgba(32,217,255,0.12)] select-none"
        style={{ aspectRatio: `${pageWidth || 841.89} / ${pageHeight || 595.28}` }}
      >
        <canvas ref={canvasRef} className="block h-full w-full object-contain" />

        {rendering && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#080B1C]/65 text-xs font-mono uppercase tracking-widest text-cyan backdrop-blur-sm">
            Rendering template preview…
          </div>
        )}

        {renderError && (
          <div className="absolute inset-0 flex items-center justify-center bg-rose-950/90 p-6 text-center text-sm text-rose-200">
            {renderError}
          </div>
        )}

        {/* Interactive Overlay Fields */}
        {!renderError &&
          FIELD_KEYS.map(({ key, tag }) => {
            const cfg = fields?.[key];
            if (!cfg) return null;
            const selected = activeFieldKey === key;
            const rawText = previewValues?.[key] || tag;
            const displayText = cfg.uppercase ? String(rawText).toUpperCase() : rawText;
            const cssFont = CSS_FONT_MAP[cfg.fontFamily] || CSS_FONT_MAP.timesBold;
            const fontPx = Math.max(8, (Number(cfg.fontSize) || 16) * pointScale);

            return (
              <div
                key={key}
                role="button"
                tabIndex={0}
                onClick={() => onSelectField(key)}
                onPointerDown={(e) => {
                  e.preventDefault();
                  onSelectField(key);
                  dragRef.current = {
                    key,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startXPct: Number(cfg.xPct) || 0,
                    startYPct: Number(cfg.yPct) || 0,
                  };
                }}
                style={{
                  left: `${cfg.xPct}%`,
                  top: `${cfg.yPct}%`,
                  width: `${cfg.maxWidthPct}%`,
                  transform: 'translateY(-78%)',
                  textAlign: cfg.align || 'center',
                  color: cfg.color || '#111827',
                  fontSize: `${fontPx}px`,
                  lineHeight: 1.15,
                  ...cssFont,
                }}
                className={`absolute cursor-move whitespace-nowrap overflow-hidden text-ellipsis rounded px-1 transition-shadow ${
                  selected
                    ? 'z-20 ring-2 ring-[#20D9FF] bg-[#20D9FF]/10 shadow-[0_0_16px_rgba(32,217,255,0.45)]'
                    : 'z-10 ring-1 ring-dashed ring-sky-500/45 hover:ring-[#FF8A00]'
                }`}
                title={`Drag to reposition ${tag}`}
              >
                {displayText}
              </div>
            );
          })}
      </div>
    </div>
  );
}
