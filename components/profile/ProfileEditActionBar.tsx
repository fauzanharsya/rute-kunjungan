import * as React from "react";

import { ActionBarSurface } from "@/components/layout/ActionBarSurface";

export interface ProfileEditActionBarProps {
  children: React.ReactNode;
}

export function ProfileEditActionBar({ children }: ProfileEditActionBarProps) {
  return (
    <ActionBarSurface
      width="compact"
      className="mt-auto shadow-[0px_-4px_6px_-1px_rgba(0,0,0,0.05)]"
      innerClassName="flex gap-3 px-5"
    >
      {children}
    </ActionBarSurface>
  );
}
