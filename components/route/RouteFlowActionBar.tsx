import { ActionBarSurface } from "@/components/layout/ActionBarSurface";
import type { ActionBarSurfaceProps } from "@/components/layout/ActionBarSurface";

export type RouteFlowActionBarProps = ActionBarSurfaceProps;

export function RouteFlowActionBar({
  width = "standard",
  innerClassName,
  className,
  children,
  ...props
}: RouteFlowActionBarProps) {
  return (
    <ActionBarSurface
      width={width}
      innerClassName={innerClassName}
      className={className}
      {...props}
    >
      {children}
    </ActionBarSurface>
  );
}
