import { useEffect, useRef, useState } from "react";

type Props = {
  onResult: (code: string) => void;
};

export function QrScanner({ onResult }: Props) {
  const containerId = useRef(`qr-${Math.random().toString(36).slice(2)}`);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const scanner = new Html5Qrcode(containerId.current);
        scannerRef.current = scanner as unknown as { stop: () => Promise<void>; clear: () => void };
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decoded) => {
            onResult(decoded.trim());
            scanner.stop().then(() => scanner.clear()).catch(() => undefined);
            setActive(false);
          },
          () => undefined,
        );
      } catch {
        if (!cancelled) {
          setError("Камера недоступна. Введите код вручную.");
          setActive(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      scannerRef.current = null;
      s?.stop().then(() => s.clear()).catch(() => undefined);
    };
  }, [active, onResult]);

  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-lg">Сканирование QR</h3>
        <button
          type="button"
          className="btn btn-outline hover:opacity-80"
          onClick={() => setActive((v) => !v)}
        >
          {active ? "Остановить" : "Включить камеру"}
        </button>
      </div>

      <div id={containerId.current} className="mt-3 overflow-hidden rounded" />

      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const value = manual.trim();
          if (!value) return;
          onResult(value);
          setManual("");
        }}
      >
        <input
          className="field font-mono"
          placeholder="Код ковра вручную"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
        />
        <button type="submit" className="btn btn-primary hover:opacity-90">
          Найти
        </button>
      </form>
    </div>
  );
}
