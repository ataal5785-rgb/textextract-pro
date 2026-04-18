import { useRouterState } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";

const STEPS = [
  { label: "Upload", path: "/" },
  { label: "Extract", path: "/extract" },
  { label: "Edit", path: "/image-editor" },
  { label: "Export", path: "/extract", anchor: "export" },
] as const;

function getStepIndex(pathname: string): number {
  if (pathname === "/") return 0;
  if (pathname === "/extract") return 1;
  if (pathname === "/image-editor") return 2;
  return 0;
}

export function StepIndicator() {
  const { location } = useRouterState();
  const currentStep = getStepIndex(location.pathname);

  const handleExportClick = (e: React.MouseEvent, anchor?: string) => {
    if (anchor) {
      e.preventDefault();
      const el = document.getElementById(anchor);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    }
  };

  return (
    <nav
      className="flex items-center gap-1 sm:gap-2"
      aria-label="Workflow steps"
      data-ocid="step_indicator"
    >
      {STEPS.map((step, index) => {
        const isCompleted = index < currentStep;
        const isCurrent = index === currentStep;
        const isLastStep = index === STEPS.length - 1;
        const hasAnchor = "anchor" in step && step.anchor;

        return (
          <div key={step.label} className="flex items-center gap-1 sm:gap-2">
            <a
              href={hasAnchor ? `${step.path}#${step.anchor}` : step.path}
              onClick={(e) =>
                handleExportClick(e, hasAnchor ? step.anchor : undefined)
              }
              data-ocid={`step.${index + 1}.link`}
              className={[
                "flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium transition-smooth",
                isCompleted
                  ? "text-primary bg-primary/10 hover:bg-primary/15"
                  : isCurrent
                    ? "text-foreground bg-secondary font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/50",
              ].join(" ")}
            >
              <span
                className={[
                  "flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold transition-smooth",
                  isCompleted
                    ? "bg-primary text-primary-foreground"
                    : isCurrent
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground",
                ].join(" ")}
              >
                {isCompleted ? (
                  <CheckIcon className="w-2.5 h-2.5" />
                ) : (
                  <span>{index + 1}</span>
                )}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </a>
            {!isLastStep && (
              <span className="text-border text-xs hidden sm:inline">→</span>
            )}
          </div>
        );
      })}
    </nav>
  );
}
