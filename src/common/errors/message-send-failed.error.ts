import { ServiceUnavailableException } from '@nestjs/common';

/**
 * Thrown when whatsapp-web.js's in-page send resolves without a Message object
 * (`sendMessage` returns `undefined`) — observed when the WhatsApp Web page
 * navigates/reloads mid-send (logged as "Execution context was destroyed" /
 * "detached Frame" immediately after). The phone may still receive the message
 * over the websocket even though this result is empty, so this only means
 * OpenWA could not confirm the send — not that delivery necessarily failed.
 * Extends `ServiceUnavailableException` so it maps to HTTP 503 (retryable)
 * instead of an unhandled TypeError surfacing as a generic 500.
 */
export class MessageSendFailedError extends ServiceUnavailableException {
  constructor(message = 'WhatsApp did not confirm the message was sent. Please retry.') {
    super(message);
  }
}
