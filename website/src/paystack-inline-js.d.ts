declare module '@paystack/inline-js' {
  export interface ResumeTransactionResult {
    reference: string;
    status?: string;
    message?: string;
  }

  export interface ResumeTransactionCallbacks {
    onSuccess?: (transaction: ResumeTransactionResult) => void;
    onCancel?: () => void;
    onError?: (error: { message?: string }) => void;
  }

  export default class Paystack {
    resumeTransaction(accessCode: string, callbacks?: ResumeTransactionCallbacks): unknown;
  }
}
