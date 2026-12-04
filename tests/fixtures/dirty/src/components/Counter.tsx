import { useState } from "react";

interface CounterProps {
  label: string;
}

export function Counter({ label }: Readonly<CounterProps>) {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      {label}: {count}
    </button>
  );
}
