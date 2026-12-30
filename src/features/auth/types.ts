export type AuthFieldErrors = Partial<
  Record<"email" | "password" | "confirmPassword", string>
>;

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: AuthFieldErrors;
  /** Preserved non-sensitive email input after recoverable errors. */
  email?: string;
}

export const INITIAL_AUTH_ACTION_STATE: AuthActionState = {
  status: "idle",
};
