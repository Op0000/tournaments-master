import {
  SlashCommandBuilder,
  EmbedBuilder
} from 'discord.js';
import os from 'os';
import fs from 'fs';
import path from 'path';

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor(seconds / 3600) % 24;
  const m = Math.floor(seconds / 60) % 60;
  const s = Math.floor(seconds % 60);
  return `${d}d ${h}h ${m}m ${s}s`;
}

function formatBytes(bytes) {
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  if (bytes === 0) return '0 B';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

function getDiskUsage() {
  try {
    const stats = fs.statSync('/');
    return 'Available';
  } catch {
    return 'Unavailable';
  }
}

export const data = new SlashCommandBuilder()
  .setName('status')
  .setDescription('Show detailed bot and system status');

export async function execute(interaction) {
  await interaction.deferReply({ ephemeral: true });

  const client = interaction.client;

  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();

  const embed = new EmbedBuilder()
    .setColor('#5865F2')
    .setTitle('📊 Bot Status')
    .setThumbnail(client.user.displayAvatarURL())
    .addFields(
      {
        name: '🤖 Bot',
        value: [
          `**Name:** ${client.user.tag}`,
          `**ID:** ${client.user.id}`,
          `**Servers:** ${client.guilds.cache.size}`,
          `**Users:** ${client.users.cache.size}`
        ].join('\n'),
        inline: false
      },
      {
        name: '⏱ Uptime',
        value: formatUptime(process.uptime()),
        inline: true
      },
      {
        name: '📡 Latency',
        value: `**WebSocket:** ${client.ws.ping} ms`,
        inline: true
      },
      {
        name: '🧠 Memory',
        value: [
          `**Used:** ${formatBytes(memoryUsage.rss)}`,
          `**Heap:** ${formatBytes(memoryUsage.heapUsed)} / ${formatBytes(memoryUsage.heapTotal)}`,
          `**Free System:** ${formatBytes(freeMem)}`
        ].join('\n'),
        inline: false
      },
      {
        name: '🖥 CPU',
        value: [
          `**Model:** ${os.cpus()[0].model}`,
          `**Cores:** ${os.cpus().length}`,
          `**Load (1m):** ${os.loadavg()[0].toFixed(2)}`
        ].join('\n'),
        inline: false
      },
      {
        name: '💾 Storage',
        value: `**Status:** ${getDiskUsage()}`,
        inline: true
      },
      {
        name: '📦 Environment',
        value: [
          `**Node.js:** ${process.version}`,
          `**Discord.js:** ${client.constructor.name}`,
          `**Platform:** ${os.platform()} (${os.arch()})`
        ].join('\n'),
        inline: false
      }
    )
    .setFooter({
      text: `PID: ${process.pid} • ${new Date().toLocaleString()}`
    });

  await interaction.editReply({
    embeds: [embed],
    ephemeral: true
  });
}
