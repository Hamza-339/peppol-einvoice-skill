/** Thrown when canonical invoice input is missing required fields or malformed. */
export class InvoiceInputError extends Error {
  override readonly name = "InvoiceInputError";

  constructor(message: string) {
    super(message);
  }
}
