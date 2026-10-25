"use client";

import { useCallback, useState } from "react";
import type { DiscardRouteChangesDialogProps } from "@/components/route/DiscardRouteChangesDialog";

interface RouteEditBackOptions {
  editing: boolean;
  hasEditChanges: boolean;
  cancelEdit: () => boolean;
  onFlowBack: () => void;
}

export function useRouteEditBack({ editing, hasEditChanges, cancelEdit, onFlowBack }: RouteEditBackOptions) {
  const [discardOpen, setDiscardOpen] = useState(false);

  const onBack = useCallback(() => {
    if (!editing) {
      onFlowBack();
      return;
    }
    if (hasEditChanges) {
      setDiscardOpen(true);
      return;
    }
    cancelEdit();
  }, [editing, hasEditChanges, cancelEdit, onFlowBack]);

  const discardDialog: DiscardRouteChangesDialogProps = {
    open: discardOpen,
    onOpenChange: setDiscardOpen,
    onDiscard: () => { cancelEdit(); },
  };

  return { onBack, discardDialog };
}
