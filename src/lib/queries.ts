import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { TransactionInput } from "@shared/schemas";
import { api } from "./api";

type ListParams = Parameters<typeof api.transactions>[0];

export const useUser = () => useQuery({ queryKey: ["user"], queryFn: api.me });

export const useSummary = () =>
  useQuery({ queryKey: ["summary"], queryFn: api.summary });

export const useTransactions = (params: ListParams) =>
  useQuery({
    queryKey: ["transactions", params],
    queryFn: () => api.transactions(params),
    placeholderData: keepPreviousData,
  });

export const useBudgets = (month: string) =>
  useQuery({
    queryKey: ["budgets", month],
    queryFn: () => api.budgets(month),
    enabled: month !== "",
  });

export const useGoals = () =>
  useQuery({ queryKey: ["goals"], queryFn: api.goals });

/** Runs a change, then refreshes whatever it can affect before it counts as done. */
function useChange<V>(run: (variables: V) => Promise<unknown>, keys: string[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all(
        keys.map((key) => client.invalidateQueries({ queryKey: [key] })),
      ),
  });
}

const ENTRY_VIEWS = ["transactions", "summary", "budgets"];

export const useSaveTransaction = () =>
  useChange(
    ({ id, input }: { id?: string; input: TransactionInput }) =>
      id ? api.updateTransaction(id, input) : api.createTransaction(input),
    ENTRY_VIEWS,
  );

export const useDeleteTransaction = () =>
  useChange(api.deleteTransaction, ENTRY_VIEWS);

/** For the several small forms that change budgets and goals. */
export const usePlanChange = () =>
  useChange((work: () => Promise<unknown>) => work(), ["budgets", "goals"]);
