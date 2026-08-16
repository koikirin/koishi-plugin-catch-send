import { Context, Schema, Session, Fragment, Universal, h } from 'koishi'

declare module 'koishi' {
  interface Events {
    'send-error'(session: Session, fragment: Fragment, options: Universal.SendOptions, error: any): boolean | void
  }
}

export const name = 'catch-send'

export interface Config {}

export const Config: Schema<Config> = Schema.object({})

export function apply(ctx: Context, config: Config) {
  const sessionMixin = ctx.root.koishi.session as Session
  const originalSend = sessionMixin.send

  const patchedSend = async function (
    this: Session,
    fragment: Fragment,
    options: Universal.SendOptions = {},
  ) {
    const elements = h.normalize(fragment)
    if (!elements.length) return
    options.session = this
    return this.bot.sendMessage(this.channelId, elements, this.event.referrer, options).catch<string[]>((error) => {
      if (!ctx.bail('send-error', this, fragment, options, error)) {
        ctx.logger('session').warn(error)
      }
      return []
    })
  }

  ctx.effect(() => {
    sessionMixin.send = patchedSend
    return () => {
      if (sessionMixin.send === patchedSend) {
        sessionMixin.send = originalSend
      }
    }
  })
}
