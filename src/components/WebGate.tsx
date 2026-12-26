// Only the web version needs this (WebGate.web.tsx). In the phone app it does nothing.
import type { ReactNode } from 'react';

export function WebGate({ children }: { children: ReactNode }) {
  return children;
}
