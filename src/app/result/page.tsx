import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultView } from "./result-view";

export const metadata: Metadata = { title: "판정 결과" };
export default function Page() {
  return (
    <Suspense>
      <ResultView />
    </Suspense>
  );
}
