/** Standard result returned by every form Server Action. */
export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** Extra data for the client, e.g. a tracking code. */
  data?: Record<string, string>;
};

export const initialState: ActionState = { ok: false };

export const fail = (message: string, fieldErrors?: ActionState["fieldErrors"]): ActionState => ({
  ok: false,
  message,
  fieldErrors,
});
