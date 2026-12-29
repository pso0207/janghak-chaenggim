/** 학번, 전화번호, 이메일, 계좌번호로 보이는 값을 가린다. */
export function maskPersonal(text: string): { text: string; masked: boolean } {
  const out = text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[이메일]")
    .replace(/\b01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}\b/g, "[전화번호]")
    .replace(/\b\d{6}-?[1-4]\d{6}\b/g, "[주민등록번호]")
    .replace(/\b(?:19|20)\d{7}\b/g, "[학번]")
    .replace(/\b\d{3,6}-\d{2,6}-\d{4,8}(?:-\d{1,3})?\b/g, (m) => (/^051-/.test(m) ? m : "[계좌번호]"));
  return { text: out, masked: out !== text };
}
