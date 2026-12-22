import { centsToDecimal } from "../../../shared/money";
import type { Transaction } from "../../../shared/types";

/**
 * Quotes a text cell. Spreadsheets run cells that start with these characters
 * as formulas, so such text gets a leading apostrophe.
 */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function* toCsv(
  rows: AsyncIterable<Transaction>,
): AsyncGenerator<string> {
  // The byte-order mark makes Excel read the file as UTF-8.
  yield "\uFEFFDate,Description,Category,Type,Amount\r\n";
  for await (const t of rows) {
    yield `${t.date},${cell(t.description)},${cell(t.category)},${t.type},${centsToDecimal(t.amountCents)}\r\n`;
  }
}
