import { Check } from 'lucide-react'

import { cn } from '@/lib/cn'

export interface OnboardingStepperProps {
  currentStep: number
  totalSteps: number
}

const STEP_LABELS = ['Hồ sơ', 'Sở thích', 'Gợi ý', 'Hoàn tất']

/**
 * Stepper 4 bước:
 * - Desktop (md+): vòng tròn + đường nối ngang.
 * - Mobile: thanh tiến độ + nhãn "Bước x/4".
 */
export function OnboardingStepper({ currentStep, totalSteps }: OnboardingStepperProps) {
  const progressPercent = Math.round((currentStep / totalSteps) * 100)

  return (
    <div className="w-full">
      {/* Mobile: progress bar */}
      <div className="flex flex-col gap-1.5 md:hidden" aria-hidden="true">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <span className="text-xs font-semibold text-text-muted">
          Bước {currentStep}/{totalSteps}
        </span>
      </div>

      {/* Desktop: stepper ngang */}
      <ol
        className="hidden items-center justify-between gap-2 md:flex"
        aria-label="Tiến độ onboarding"
      >
        {Array.from({ length: totalSteps }, (_, index) => {
          const stepNumber = index + 1
          const isDone = stepNumber < currentStep
          const isCurrent = stepNumber === currentStep
          return (
            <li key={stepNumber} className="flex flex-1 items-center gap-2 last:flex-none">
              <span
                aria-current={isCurrent ? 'step' : undefined}
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  isDone && 'bg-teal text-white',
                  isCurrent && 'bg-primary text-white ring-4 ring-primary/20',
                  !isDone && !isCurrent && 'bg-border text-text-muted',
                )}
              >
                {isDone ? <Check aria-hidden="true" className="size-4" /> : stepNumber}
              </span>
              <span
                className={cn('text-xs font-semibold', isCurrent ? 'text-text' : 'text-text-muted')}
              >
                {STEP_LABELS[index]}
              </span>
              {stepNumber < totalSteps && (
                <span
                  aria-hidden="true"
                  className={cn('h-0.5 flex-1 rounded-full', isDone ? 'bg-teal' : 'bg-border')}
                />
              )}
            </li>
          )
        })}
      </ol>
      {/* Thông báo cho screen reader */}
      <p className="sr-only" aria-live="polite">
        Bước {currentStep} trên {totalSteps}
      </p>
    </div>
  )
}
