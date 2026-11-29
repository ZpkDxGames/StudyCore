import type { ReactNode } from "react";

// The route content enters independently of the persistent layout and providers.
export default function Template({ children }: { children: ReactNode }) {
  return <div className="study-route-frame">{children}</div>;
}
