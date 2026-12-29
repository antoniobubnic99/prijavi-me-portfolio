const PRINTNODE_BASE = 'https://api.printnode.com';

function getAuthHeader(): string {
  const key = process.env.PRINTNODE_API_KEY!;
  return `Basic ${Buffer.from(key + ':').toString('base64')}`;
}

export interface PrintJob {
  id: number;
  printer: number;
  title: string;
  state: string;
  createTimestamp: string;
}

export interface PrinterStatus {
  id: number;
  name: string;
  state: string; // "connected" | "disconnected" | "error" etc.
  computer: { name: string; state: string };
}

export async function getPrinterStatus(): Promise<PrinterStatus | null> {
  const printerId = process.env.PRINTNODE_PRINTER_ID;
  if (!printerId) return null;
  try {
    const res = await fetch(`${PRINTNODE_BASE}/printers/${printerId}`, {
      headers: { Authorization: getAuthHeader() },
      next: { revalidate: 60 }, // cache 60s — avoids hammering PrintNode on every admin page load
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data[0] ?? null : data;
  } catch {
    return null;
  }
}

export async function sendPrintJob(
  pdfBase64: string,
  title: string,
  copies = 1
): Promise<number> {
  const printerId = parseInt(process.env.PRINTNODE_PRINTER_ID!);

  const res = await fetch(`${PRINTNODE_BASE}/printjobs`, {
    method: 'POST',
    headers: {
      Authorization: getAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      printer: printerId,
      title,
      contentType: 'pdf_base64',
      content: pdfBase64,
      source: 'Prijavi me na natječaj',
      options: {
        copies,
        duplex: 'one-sided',
        'fit-to-page': true,
        color: false,
      },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`PrintNode sendJob error: ${err}`);
  }

  return res.json();
}

