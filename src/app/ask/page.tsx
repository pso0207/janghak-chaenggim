import type { Metadata } from "next";
import { Suspense } from "react";
import { AskView } from "./ask-view";

export const metadata: Metadata = { title: "질문하기" };
export default function Page() {
  return (
    <Suspense>
      <AskView />
    </Suspense>
  );
}
