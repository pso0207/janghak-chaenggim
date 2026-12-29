import type { Metadata } from "next";
import { ChecklistView } from "./checklist-view";

export const metadata: Metadata = { title: "서류·마감" };
export default function Page() {
  return <ChecklistView />;
}
