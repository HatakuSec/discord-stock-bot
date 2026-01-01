import pino from 'pino';
import { Client, GatewayIntentBits, AttachmentBuilder } from 'discord.js';

import { validateTicker } from './core/validate.js';
import { renderMarkdown } from './core/render/markdown.js';
import { buildReportEmbed } from './core/render/discord.js';
import { shouldAttachReport, makeReportFilename } from './bot-utils.js';

import { generateReport } from './index.js';

const logger = pino({ level: process.env.LOG_LEVEL ?? 'info' });

type Options = {
  token?: string;
  clientId?: string;
  guildId?: string | undefined;
  maxConcurrency?: number;
};

class Semaphore {
  private max: number;
  private active = 0;
  private queue: Array<() => void> = [];

  constructor(max = 2) {
    this.max = max;
  }

  async acquire(): Promise<() => void> {
    if (this.active < this.max) {
      this.active++;
      return () => this.release();
    }
    return new Promise((resolve) => {
      this.queue.push(() => {
        this.active++;
        resolve(() => this.release());
      });
    });
  }

  private release() {
    this.active = Math.max(0, this.active - 1);
    const next = this.queue.shift();
    if (next) next();
  }
}

export async function startBot(opts: Options = {}) {
  const token = opts.token ?? process.env.DISCORD_TOKEN;
  const clientId = opts.clientId ?? process.env.DISCORD_CLIENT_ID;
  const guildId = opts.guildId ?? process.env.DISCORD_GUILD_ID;
  const maxConcurrency = opts.maxConcurrency ?? Number(process.env.MAX_CONCURRENCY ?? 2);

  if (!token || !clientId) {
    logger.warn('DISCORD_TOKEN or DISCORD_CLIENT_ID not provided; bot will not start');
    return { client: null, stop: async () => {} };
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const sem = new Semaphore(maxConcurrency);

  const commands = [
    {
      name: 'report',
      description: 'Generate a fundamentals quality report for a ticker',
      options: [
        {
          name: 'ticker',
          description: 'Ticker symbol (e.g., AAPL)',
          type: 3, // STRING
          required: true,
        },
      ],
    },
  ];

  client.once('ready', async () => {
    logger.info({ app: 'discord-bot', clientId, guildId }, 'discord client ready');
    try {
      if (guildId) {
        await client.application?.commands.set(commands as any, guildId);
        logger.info({ guildId }, 'registered guild commands');
      } else {
        await client.application?.commands.set(commands as any);
        logger.info('registered global commands');
      }
    } catch (err: any) {
      logger.error({ err }, 'failed to register commands');
    }
  });

  client.on('interactionCreate', async (interaction) => {
    try {
      if (!interaction.isCommand()) return;
      if (interaction.commandName !== 'report') return;

      logger.info(
        { evt: 'interaction.received', user: interaction.user?.id, guildId: interaction.guildId, channelId: interaction.channelId, command: interaction.commandName },
        'interaction received'
      );

      const tickerRaw = String((interaction as any).options?.getString('ticker', true) ?? '').trim();
      // quick validation
      if (!/^[A-Za-z0-9.-]{1,10}$/.test(tickerRaw)) {
        await interaction.reply({ content: 'Invalid ticker format', ephemeral: true });
        return;
      }

      await interaction.deferReply({ ephemeral: true });

      logger.info({ evt: 'interaction.processing.start', command: 'report' }, 'processing report');

      const release = await sem.acquire();
      try {
        const ticker = validateTicker(tickerRaw);
        const start = Date.now();
        const report = await generateReport(ticker);
        const md = renderMarkdown(report);
        const embed = buildReportEmbed(report);

        if (shouldAttachReport(md)) {
          const buf = Buffer.from(md, 'utf8');
          const filename = makeReportFilename(ticker);
          const attachment = new AttachmentBuilder(buf, { name: filename });
          await interaction.editReply({ content: `Report for ${ticker} attached.`, files: [attachment as any] });
        } else {
          // send a rich embed inline
          await interaction.editReply({ embeds: [embed as any] });
        }
        const took = Date.now() - start;
        logger.info({ evt: 'interaction.processing.complete', ticker, tookMs: took }, 'finished processing report');
      } finally {
        release();
      }
    } catch (err: any) {
      logger.error({ err }, 'interaction handler error');
      try {
        const i: any = interaction;
        // runtime error shape may vary; guard before calling includes
        if (err && typeof err.message === 'string' && err.message.includes && i.deferred) {
          await i.editReply({ content: `Error: ${String(err.message ?? err)}` });
        } else if (!i.replied) {
          await i.reply({ content: `Error: ${String(err.message ?? err)}`, ephemeral: true });
        }
      } catch (e) {
        logger.error({ err: e }, 'failed to reply error');
      }
    }
  });

  await client.login(token);

  return {
    client,
    stop: async () => {
      try {
        await client.destroy();
      } catch (e) {
        logger.warn({ err: e }, 'error destroying client');
      }
    },
  };
}

export default startBot;
