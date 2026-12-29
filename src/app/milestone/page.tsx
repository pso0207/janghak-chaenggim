import type { Metadata } from "next";
import { MilestoneView } from "./milestone-view";

export const metadata: Metadata = { title: "마일스톤" };
export default function Page() {
  return <MilestoneView />;
}
