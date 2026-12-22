import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ExpenseCategory } from '@shared/categories';
import type { TransactionInput } from '@shared/schemas';
import { api } from './api';

type ListParams = Parameters<typeof api.transactions>[0];

export const useUser = () => useQuery({ queryKey: ['user'], queryFn: api.me });

export const useSummary = (month: string) =>
  useQuery({
    queryKey: ['summary', month],
    queryFn: () => api.summary(month),
    placeholderData: keepPreviousData,
  });

export const useTransactions = (params: ListParams) =>
  useQuery({
    queryKey: ['transactions', params],
    queryFn: () => api.transactions(params),
    placeholderData: keepPreviousData,
  });

export const useBudgets = () => useQuery({ queryKey: ['budgets'], queryFn: api.budgets });

/** Any change to an entry can move every total, so both views refresh. */
function useEntryMutation<V>(mutationFn: (variables: V) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['transactions'] }),
        client.invalidateQueries({ queryKey: ['summary'] }),
      ]),
  });
}

export const useSaveTransaction = () =>
  useEntryMutation(({ id, input }: { id?: string; input: TransactionInput }) =>
    id ? api.updateTransaction(id, input) : api.createTransaction(input),
  );

export const useDeleteTransaction = () =>
  useEntryMutation((id: string) => api.deleteTransaction(id));

/** A null limit removes the budget. */
export function useSaveBudget() {
  const client = useQueryClient();
  return useMutation<unknown, Error, { category: ExpenseCategory; limitCents: number | null }>({
    mutationFn: ({ category, limitCents }) =>
      limitCents === null ? api.removeBudget(category) : api.setBudget(category, limitCents),
    onSuccess: () => client.invalidateQueries({ queryKey: ['budgets'] }),
  });
}
