import { useState } from "react";

export function BadHooks({ enabled }: { enabled: boolean }) {
  if (enabled) {
    const [value] = useState("on");
    return <span>{value}</span>;
  }
  return <span>off</span>;
}
