/** What a form shows after it was sent. */
export interface FormState {
  error?: string;
  /** Ask for a new authenticator code, then send again. */
  codeNeeded?: boolean;
  /** How often it was sent, for what has to be new each time. */
  tries?: number;
  /** Counts up with each success, so a form can close or empty itself. */
  done?: number;
}
