import {
  IDB_PREVIEW_HINT_CHANNEL,
  type RevisionHintMessage,
} from "./types";

export interface RevisionHintSubscription {
  notifyCommitted(revision: number): void;
  dispose(): void;
}

/**
 * Lightweight cross-tab refresh hint channel using BroadcastChannel + window
 * focus/visibilitychange. Explicitly a UI refresh hint ONLY — correctness and
 * stale-writer rejection are enforced solely by IndexedDB readwrite transactions.
 */
export function createRevisionHintSubscription(
  onRefreshHint: () => void,
): RevisionHintSubscription {
  const senderId = `tab-${Math.random().toString(36).slice(2, 10)}`;
  let channel: BroadcastChannel | null = null;

  if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(IDB_PREVIEW_HINT_CHANNEL);
      channel.onmessage = (event: MessageEvent<unknown>) => {
        const data = event.data as Partial<RevisionHintMessage> | null;
        if (
          data &&
          data.type === "revision-committed" &&
          data.senderId !== senderId
        ) {
          onRefreshHint();
        }
      };
    } catch {
      channel = null;
    }
  }

  const handleFocus = () => {
    onRefreshHint();
  };

  const handleVisibility = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      onRefreshHint();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("focus", handleFocus);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibility);
  }

  return {
    notifyCommitted(revision: number) {
      if (!channel) {
        return;
      }
      try {
        const message: RevisionHintMessage = {
          type: "revision-committed",
          revision,
          senderId,
        };
        channel.postMessage(message);
      } catch {
        // Hint delivery is best-effort only; never affects transaction correctness.
      }
    },
    dispose() {
      if (channel) {
        try {
          channel.close();
        } catch {
          // Ignore close errors during unmount.
        }
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", handleFocus);
      }
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibility);
      }
    },
  };
}
