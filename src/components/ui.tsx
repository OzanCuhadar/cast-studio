/** Small, shared building blocks so every screen looks the same. */
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

type ButtonVariant = 'primary' | 'brand' | 'secondary' | 'danger' | 'ghost';

const BUTTON_STYLE: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-paper shadow-sm hover:bg-ink/85',
  /** White pill with a gradient border: the main call to action on a screen. */
  brand: 'border-brand text-ink shadow-sm hover:shadow-md',
  secondary: 'border border-line bg-surface text-ink shadow-xs hover:border-ink/25',
  danger: 'border border-line bg-surface text-missing hover:bg-missing-bg',
  ghost: 'text-ink-soft hover:bg-ink/5 hover:text-ink',
};

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 ${BUTTON_STYLE[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({
  id,
  title,
  description,
  actions,
  children,
}: {
  /** For jumping to the card, e.g. from the Step 1 bar. */
  id?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="min-w-0 scroll-mt-20 rounded-2xl border border-line/80 bg-surface/90 p-5 shadow-[0_1px_2px_rgb(23_24_28/0.04),0_10px_30px_-14px_rgb(23_24_28/0.1)]"
    >
      {/* flex-wrap: on narrow screens the buttons move under the title instead of overflowing. */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-[1_1_14rem]">
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {description && <p className="mt-1 text-sm text-ink-soft">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

const FIELD =
  'w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm transition focus:border-violet focus:ring-3 focus:ring-violet/15 focus:outline-none';

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="text" {...props} className={`${FIELD} ${props.className ?? ''}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={2} {...props} className={`${FIELD} resize-y ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${FIELD} ${props.className ?? ''}`} />;
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-semibold text-ink-soft">
      {children}
    </label>
  );
}

/** The human code of an item, e.g. "H-2". */
export function Code({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block min-w-12 shrink-0 rounded-md bg-code-bg px-1.5 py-0.5 text-center font-mono text-xs font-bold text-code">
      {children}
    </span>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-line bg-surface/50 px-4 py-3 text-sm text-ink-soft">
      {children}
    </p>
  );
}

/** Small uppercase label above a title, in the accent colour (gradient text is too faint this small). */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-bold tracking-widest uppercase">
      <span className="text-accent">{children}</span>
    </p>
  );
}

export function PageHeader({
  step,
  title,
  description,
}: {
  step?: string;
  title: string;
  description: ReactNode;
}) {
  return (
    <header className="mb-6">
      {step && <Eyebrow>{step}</Eyebrow>}
      <h1 className="mt-1 text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">{description}</p>
    </header>
  );
}
