"use client";

import App from "@/ui/src/App";
import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

export default function Home() {
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);
  if (!isClient) {
    return (
      <main
        className="grid min-h-screen place-items-center bg-[#F7F9F8]"
        aria-busy="true"
        aria-label="Carregando ALPHA CARTELAS"
      />
    );
  }
  return <App />;
}
