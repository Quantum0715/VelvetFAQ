import { useState } from 'react';
import {
  ArrowRight,
  Cpu,
  FileCheck2,
  HardDrive,
  Lock,
  MessageCircleQuestion,
  ShieldAlert,
} from 'lucide-react';
import { FLOW_STEPS } from '../data/landingContent';

const STEP_ICONS = [
  MessageCircleQuestion,
  ShieldAlert,
  Lock,
  Cpu,
  FileCheck2,
  HardDrive,
];

export default function HowItWorksSection() {
  const [activeStepId, setActiveStepId] = useState<string>(FLOW_STEPS[0].id);
  const activeStep = FLOW_STEPS.find((s) => s.id === activeStepId) ?? FLOW_STEPS[0];

  return (
    <section
      id="how-it-works"
      className="border-b border-[var(--vf-border)] bg-[var(--vf-bg)] py-16 lg:py-24 transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-[var(--vf-kicker)]">
            02. System Architecture
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--vf-text)] text-balance sm:text-4xl">
            How VelvetFAQ Works
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--vf-text-muted)]">
            Follow the six-stage visual flow from question entry to sanitized FAQ output. Select
            any stage in the diagram to inspect its exact behavior and security guardrail.
          </p>
        </div>

        {/* Visual Flow Diagram */}
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {FLOW_STEPS.map((step, index) => {
            const Icon = STEP_ICONS[index] ?? Cpu;
            const isSelected = step.id === activeStep.id;
            return (
              <div key={step.id} className="relative flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => setActiveStepId(step.id)}
                  aria-pressed={isSelected}
                  className={`group flex w-full flex-col justify-start gap-4 rounded-xl border p-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--vf-accent)] ${
                    isSelected
                      ? 'border-[var(--vf-accent)] bg-[var(--vf-accent)] text-[var(--vf-on-accent)] shadow-md'
                      : 'border-[var(--vf-border)] bg-[var(--vf-surface)] text-[var(--vf-text)] hover:border-[var(--vf-border-strong)]/60 hover:bg-[var(--vf-surface-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isSelected ? 'text-[var(--vf-on-accent)]' : 'text-[var(--vf-kicker)]'
                      }`}
                    >
                      {step.stepNumber}
                    </span>
                    <Icon
                      className={`h-4 w-4 transition-colors ${
                        isSelected ? 'text-[var(--vf-on-accent)]' : 'text-[var(--vf-kicker)]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold leading-snug">{step.title}</h3>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        isSelected ? 'text-[var(--vf-on-accent)]/80' : 'text-[var(--vf-text-muted)]'
                      }`}
                    >
                      {step.shortLabel}
                    </p>
                  </div>
                </button>

                {index < FLOW_STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden lg:flex items-center justify-center text-[var(--vf-kicker)]"
                  >
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active Stage Inspector */}
        <div className="mt-10 grid gap-6 border-t border-[var(--vf-border)] pt-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-mono text-xs text-[var(--vf-kicker)] tabular-nums">
              Stage {activeStep.stepNumber} · {activeStep.shortLabel}
            </p>
            <h3 className="mt-1 font-display text-2xl font-semibold text-[var(--vf-text)]">
              {activeStep.title}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--vf-text-muted)]">
              {activeStep.summary}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 md:col-span-7">
            <div className="rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-5">
              <p className="text-xs font-semibold text-[var(--vf-kicker)]">
                Processing Mechanism
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--vf-text)]">
                {activeStep.mechanism}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--vf-border)] bg-[var(--vf-surface)] p-5">
              <p className="text-xs font-semibold text-[var(--vf-kicker)]">Security Guarantee</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--vf-text)]">
                {activeStep.securityRole}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
