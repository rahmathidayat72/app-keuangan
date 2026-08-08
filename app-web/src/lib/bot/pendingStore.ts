export interface PendingTransaction {
  chatId: number;
  telegramUserId: string;
  linkedUser: {
    id: string;
    name: string | null;
    role: string;
    householdId: string;
  };
  amount: number;
  type: "INCOME" | "EXPENSE";
  walletId?: string;
  pocketId?: string;
  categoryId?: string;
  walletName?: string;
  pocketName?: string;
  categoryName?: string;
  description?: string;
  confidenceScore?: number;
  pendingFields: ("wallet" | "pocket" | "category")[];
  skipPocket?: boolean;
  rawInput: string;
}

const store = new Map<number, PendingTransaction>();

export interface EditSession {
  transactionId: string;
  field: "amount" | "wallet" | "category" | "pocket" | "description";
  userId: string;
  householdId: string;
}

const editStore = new Map<number, EditSession>();

export function setPending(key: number, value: PendingTransaction) {
  store.set(key, value);
}

export function getPending(key: number): PendingTransaction | undefined {
  return store.get(key);
}

export function removePending(key: number) {
  store.delete(key);
}

export function clearPendingByUser(telegramUserId: string) {
  for (const [key, value] of store.entries()) {
    if (value.telegramUserId === telegramUserId) store.delete(key);
  }
}

export function setEditSession(key: number, session: EditSession) {
  editStore.set(key, session);
}

export function getEditSession(key: number): EditSession | undefined {
  return editStore.get(key);
}

export function removeEditSession(key: number) {
  editStore.delete(key);
}
