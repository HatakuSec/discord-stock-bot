export function shouldAttachReport(text: string, limit = 1800): boolean {
  return text.length > limit;
}

export function makeReportFilename(ticker: string) {
  const safe = String(ticker).toUpperCase().replace(/[^A-Z0-9]/g, '_');
  return `report_${safe}.md`;
}
