import type { Metadata } from "next";
import { CheckForm } from "./check-form";

export const metadata: Metadata = { title: "내 장학금 확인" };
export default function Page() {
  return <CheckForm />;
}
