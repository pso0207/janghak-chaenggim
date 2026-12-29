import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell } from "@/components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "장학챙김 | 부트캠프 장학금 신청 도우미", template: "%s | 장학챙김" },
  description: "학과, 학년, 들은 과목만 고르면 AI 부트캠프 장학금 조건과 서류, 마감을 근거와 함께 알려 줘요.",
};
export const viewport: Viewport = { themeColor: "#fbfbf8" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body className="flex min-h-dvh flex-col">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
