import log from 'electron-log'

log.transports.file.level = 'info'
log.transports.console.level = 'debug'

log.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}] [{level}] {text}'

const logger = {
  info: (...params: unknown[]) => log.info(...params),
  warn: (...params: unknown[]) => log.warn(...params),
  error: (...params: unknown[]) => log.error(...params),
  debug: (...params: unknown[]) => log.debug(...params),
  scope: (name: string) => log.scope(name)
}

export default logger
