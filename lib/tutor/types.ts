export type Role = "user" | "assistant";

export interface ChatImage {
  id: string;
  /** Object URL or data URL for display. */
  src: string;
  /** Base64 JPEG without the data: prefix, sent to the server. */
  base64: string;
  width: number;
  height: number;
}

export interface ChatMessage {
  id: string;
  role: Role;
  text: string;
  image?: ChatImage;
}

export interface StreamRequest {
  messages: readonly ChatMessage[];
  signal: AbortSignal;
  onDelta: (chunk: string) => void;
}

export type TutorErrorKind = "rate_limited" | "offline" | "server";

export class TutorError extends Error {
  constructor(
    public readonly kind: TutorErrorKind,
    message: string,
  ) {
    super(message);
  }
}

/** Swappable so the UI can run on a mock before the API exists. */
export type TutorTransport = (req: StreamRequest) => Promise<void>;
