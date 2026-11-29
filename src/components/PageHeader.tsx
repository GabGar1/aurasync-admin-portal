import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Buttons aligned to the right; they wrap below the title when there is no room. */
  actions?: ReactNode;
}

/** Standard page title block: same hierarchy and spacing on every screen, fluid sizes. */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="row-fluid shrink-0 justify-between">
      <div className="min-w-0 flex-[1_1_20rem]">
        <h1 className="page-title font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
