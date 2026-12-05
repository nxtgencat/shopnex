// A local SMTP sink for development and the sign-in tests: accepts any message, keeps the last few in memory, and prints
// nothing secret to the console. The shop's SMTP settings point here (127.0.0.1:1025), so a sign-in code is delivered for
// real and can be read back by a test that is allowed to see it.
//
// It speaks just enough SMTP for nodemailer: EHLO, MAIL FROM, RCPT TO, DATA, QUIT. No STARTTLS, no auth — it is a local
// sink, never a service. A matching HTTP endpoint on 127.0.0.1:1026 answers `GET /last-code?to=…`, so a Playwright test can
// read the code without a mailbox; it reads memory, never a database or a log.
import { createServer as createHttpServer } from 'node:http'
import { createServer, type Server, type Socket } from 'node:net'

export interface SinkMessage {
  to: string[]
  from: string
  data: string
  receivedAt: Date
}

export interface SmtpSink {
  server: Server
  port: number
  messages: SinkMessage[]
  /** The 6-digit code in the most recent message to this address, or null. */
  lastCode(to: string): string | null
  close(): Promise<void>
}

export function startSmtpSink(options: { port?: number; host?: string; keep?: number } = {}): Promise<SmtpSink> {
  const port = options.port ?? 1025
  const host = options.host ?? '127.0.0.1'
  const keep = options.keep ?? 20
  const messages: SinkMessage[] = []

  const server = createServer((socket: Socket) => handle(socket, messages, keep))

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, () => {
      resolve({
        server,
        port,
        messages,
        lastCode(to: string) {
          const wanted = extractAddress(to)
          for (let index = messages.length - 1; index >= 0; index -= 1) {
            const message = messages[index]
            if (!message) continue
            if (!message.to.some((recipient) => extractAddress(recipient) === wanted)) continue
            const match = /(?:^|\D)(\d{6})(?:\D|$)/.exec(stripQuotedPrintable(message.data))
            if (match?.[1]) return match[1]
          }
          return null
        },
        close: () =>
          new Promise<void>((done, fail) => {
            server.close((error) => (error ? fail(error) : done()))
          }),
      })
    })
  })
}

function handle(socket: Socket, messages: SinkMessage[], keep: number): void {
  let buffer = ''
  let inData = false
  let data = ''
  let from = ''
  let to: string[] = []

  socket.setEncoding('utf8')
  socket.write('220 localhost shopnex mail sink\r\n')

  socket.on('data', (chunk: string) => {
    buffer += chunk

    // In DATA mode everything up to a line with a single dot is the message body.
    if (inData) {
      data += buffer
      const end = data.indexOf('\r\n.\r\n')
      if (end === -1) {
        buffer = ''
        return
      }
      const body = data.slice(0, end)
      inData = false
      buffer = ''
      data = ''
      messages.push({ from, to, data: body, receivedAt: new Date() })
      if (messages.length > keep) messages.splice(0, messages.length - keep)
      socket.write('250 2.0.0 Ok: queued\r\n')
      return
    }

    let index = buffer.indexOf('\r\n')
    while (index !== -1) {
      const line = buffer.slice(0, index)
      buffer = buffer.slice(index + 2)
      const upper = line.toUpperCase()

      if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
        socket.write('250-localhost\r\n250 8BITMIME\r\n')
      } else if (upper.startsWith('MAIL FROM:')) {
        from = line.slice(10).trim()
        to = []
        socket.write('250 2.1.0 Ok\r\n')
      } else if (upper.startsWith('RCPT TO:')) {
        to.push(line.slice(8).trim())
        socket.write('250 2.1.5 Ok\r\n')
      } else if (upper === 'DATA') {
        inData = true
        socket.write('354 End data with <CR><LF>.<CR><LF>\r\n')
        break
      } else if (upper === 'RSET') {
        from = ''
        to = []
        socket.write('250 2.0.0 Ok\r\n')
      } else if (upper === 'QUIT') {
        socket.write('221 2.0.0 Bye\r\n')
        socket.end()
        return
      } else if (upper === 'NOOP') {
        socket.write('250 2.0.0 Ok\r\n')
      } else {
        socket.write('250 2.0.0 Ok\r\n')
      }

      index = buffer.indexOf('\r\n')
    }
  })

  socket.on('error', () => socket.destroy())
}

function extractAddress(value: string): string {
  const match = /<([^>]+)>/.exec(value)
  return (match?.[1] ?? value).trim().toLowerCase()
}

/** Quoted-printable and base64 bodies both hide a code; this undoes quoted-printable, which is what nodemailer uses here. */
function stripQuotedPrintable(text: string): string {
  return text.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  )
}

// Run directly (`tsx server/smtp-sink.ts`) for a sink on 127.0.0.1:1025 and the code endpoint on 127.0.0.1:1026.
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('smtp-sink.ts')) {
  const sink = await startSmtpSink()
  const http = createHttpServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1')
    if (url.pathname !== '/last-code') {
      response.writeHead(404).end()
      return
    }
    const to = url.searchParams.get('to') ?? ''
    const code = sink.lastCode(to)
    response.writeHead(code ? 200 : 404, { 'content-type': 'application/json' })
    response.end(JSON.stringify(code ? { code } : { code: null }))
  })
  http.listen(1026, '127.0.0.1', () => console.log(`Code reader on http://127.0.0.1:1026/last-code?to=…`))
  console.log(`SMTP sink listening on 127.0.0.1:${sink.port}`)
}
