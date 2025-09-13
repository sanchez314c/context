import { Protocol } from '../../shared/types'
import { ProtocolProvider, BaseProvider } from './base'
import { TelegramProvider } from './telegram'
import { WhatsAppProvider } from './whatsapp'
import { iMessageProvider } from './imessage'

export type { ProtocolProvider }
export { BaseProvider }
export { TelegramProvider }
export { WhatsAppProvider }
export { iMessageProvider }

/**
 * Factory function to create a ProtocolProvider for the given protocol.
 *
 * Supported protocols: Telegram, WhatsApp, iMessage.
 * Signal and Messenger are not yet implemented — calling with those
 * protocols will throw.
 */
export function createProvider(protocol: Protocol): ProtocolProvider {
  switch (protocol) {
    case Protocol.Telegram:
      return new TelegramProvider()
    case Protocol.WhatsApp:
      return new WhatsAppProvider()
    case Protocol.iMessage:
      return new iMessageProvider()
    case Protocol.Signal:
      throw new Error('Signal provider is not yet implemented')
    case Protocol.Messenger:
      throw new Error('Messenger provider is not yet implemented')
    default:
      throw new Error('Unknown protocol: ' + protocol)
  }
}
