import type { Metadata } from "next";
import { StaffView } from "./staff-view";

export const metadata: Metadata = { title: "공지 반영", robots: { index: false } };
export default function Page() {
  return <StaffView />;
}
