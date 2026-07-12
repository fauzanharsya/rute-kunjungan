import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const emptyStateIconWrapper = cva(
  "flex items-center justify-center rounded-full bg-accent text-primary",
  {
    variants: {
      size: {
        sm: "h-10 w-10 [&_svg]:h-5 [&_svg]:w-5",
        md: "h-12 w-12 [&_svg]:h-6 [&_svg]:w-6",
        lg: "h-16 w-16 [&_svg]:h-8 [&_svg]:w-8",
      },
    },
    defaultVariants: {
      size: "md",
    },
  },
);

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  size?: VariantProps<typeof emptyStateIconWrapper>["size"];
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  size,
  className,
  children,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-10 text-center",
        className,
      )}
      {...props}
    >
      <div className={cn(emptyStateIconWrapper({ size }))}>{icon}</div>
      <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
        {title}
      </h3>
      {description ? (
        <p className="mt-1 max-w-xs text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
      {children}
    </div>
  );
}