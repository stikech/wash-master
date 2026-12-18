import { useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { usePwaInstall } from "@/hooks/usePwaInstall";

export function InstallAppButton({
  variant = "outline",
  className = "",
  label = "Установить приложение",
}: {
  variant?: "primary" | "outline";
  className?: string;
  label?: string;
}) {
  const { isStandalone, isIos, triggerInstall } = usePwaInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isStandalone) return null;

  async function handleClick() {
    const result = await triggerInstall();
    if (result === "accepted") {
      toast.success("Приложение WASH МАСТЕР устанавливается");
    } else if (result === "manual") {
      setGuideOpen(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`btn ${variant === "primary" ? "btn-primary" : "btn-outline"} ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/35 p-4 backdrop-blur-[2px] sm:items-center"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="panel w-full max-w-sm space-y-4 p-5 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
                  <Smartphone className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-foreground">Установка на телефон</h3>
                  <p className="text-xs text-muted-foreground">Работает как обычное приложение</p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost h-8 min-h-0 w-8 p-0"
                onClick={() => setGuideOpen(false)}
                aria-label="Закрыть"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="space-y-2.5 text-sm text-foreground">
                <li className="flex items-start gap-2.5 rounded-xl bg-background/80 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    1
                  </span>
                  <span>
                    Нажмите кнопку <strong className="inline-flex items-center gap-1"><Share className="inline h-3.5 w-3.5" /> «Поделиться»</strong> внизу экрана Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-background/80 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    2
                  </span>
                  <span>
                    Выберите пункт <strong>«На экран «Домой»»</strong> и нажмите <strong>«Добавить»</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-foreground">
                <li className="flex items-start gap-2.5 rounded-xl bg-background/80 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    1
                  </span>
                  <span>
                    Откройте меню браузера (<strong>⋮</strong> в правом верхнем углу Chrome / Edge).
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-background/80 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    2
                  </span>
                  <span>
                    Нажмите <strong>«Установить приложение»</strong> или <strong>«Добавить на главный экран»</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              className="btn btn-primary w-full"
              onClick={() => setGuideOpen(false)}
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
}
