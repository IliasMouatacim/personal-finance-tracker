import type { TransactionFilter } from '@shared/schemas';
import { api } from './api';

export async function downloadTransactions(filter: TransactionFilter): Promise<void> {
  const url = URL.createObjectURL(await api.exportTransactions(filter));
  const link = document.createElement('a');
  link.href = url;
  link.download = filter.month ? `transactions-${filter.month}.csv` : 'transactions.csv';
  link.click();
  // Some browsers read the URL after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
