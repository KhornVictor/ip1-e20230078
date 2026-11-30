import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { Options } from 'pino-http';
import pinoPretty from 'pino-pretty';

type PrettyColors = Parameters<pinoPretty.MessageFormatFunc>[3]['colors'];

function formatStatus(statusCode: number, colors: PrettyColors): string {
  if (statusCode >= 500) return colors.red(String(statusCode));
  if (statusCode >= 400) return colors.yellow(String(statusCode));
  if (statusCode >= 300) return colors.cyan(String(statusCode));
  return colors.green(String(statusCode));
}

function createPrettyStream() {
  return pinoPretty({
    colorize: true,
    translateTime: 'SYS:HH:MM:ss.l',
    ignore: 'pid,hostname,context,req,res,responseTime',
    hideObject: true,
    messageFormat: (log, messageKey, _levelLabel, { colors }) => {
      const msg = typeof log[messageKey] === 'string' ? log[messageKey] : '';
      const context = typeof log.context === 'string' ? log.context : undefined;

      const req = log.req as { method?: string; url?: string } | undefined;
      const res = log.res as { statusCode?: number } | undefined;
      const err = log.err as { message?: string; stack?: string } | undefined;
      const trace =
        typeof log.trace === 'string'
          ? log.trace
          : typeof log.stack === 'string'
            ? log.stack
            : err?.stack;
      const responseTime =
        typeof log.responseTime === 'number'
          ? Math.round(log.responseTime)
          : undefined;

      if (req?.method && req?.url && res?.statusCode !== undefined) {
        const method = colors.cyan(req.method.padEnd(6));
        const status = formatStatus(res.statusCode, colors);
        const timing =
          responseTime !== undefined ? colors.gray(`(${responseTime}ms)`) : '';
        const errSuffix =
          res.statusCode >= 500 && err?.message
            ? ` ${colors.red(`| ${err.message}`)}`
            : '';
        return `${colors.magenta('[HTTP]')} ${method} ${req.url} -> ${status} ${timing}${errSuffix}`.trim();
      }

      const line = context ? `${colors.yellow(`[${context}]`)} ${msg}` : msg;
      if (typeof log.level === 'number' && log.level >= 50 && trace) {
        return `${line}\n${colors.red(trace)}`;
      }

      return line;
    },
  });
}

export function buildLoggerModuleOptions(): Params {
  const isTest = process.env.NODE_ENV === 'test';
  const isProduction = process.env.NODE_ENV === 'production';

  const pinoHttpOptions: Options<IncomingMessage, ServerResponse> = {
    level: isTest ? 'silent' : (process.env.LOG_LEVEL ?? 'info'),
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    customSuccessMessage: (req, res) =>
      `${req.method ?? 'HTTP'} ${req.url ?? ''} -> ${res.statusCode}`,
    customErrorMessage: (req, res, err) =>
      `${req.method ?? 'HTTP'} ${req.url ?? ''} -> ${res.statusCode}: ${err.message}`,
    serializers: {
      req: (req: IncomingMessage) => ({
        method: req.method,
        url: req.url,
      }),
      res: (res: ServerResponse) => ({
        statusCode: res.statusCode,
      }),
    },
  };

  if (isTest || isProduction) {
    return { pinoHttp: pinoHttpOptions };
  }

  return {
    pinoHttp: [pinoHttpOptions, createPrettyStream()],
  };
}
