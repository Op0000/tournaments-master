import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    PermissionFlagsBits,
    SlashCommandBuilder
} from 'discord.js';

const GUILDS_PER_PAGE = 10;
const COLLECTOR_TIMEOUT = 15 * 60 * 1000;

export const data = new SlashCommandBuilder()
    .setName('guilds')
    .setDescription('Owner-only: List all guilds the bot is in');

function buildGuildPage(guilds, page, pageCount) {
    const currentGuilds = guilds.slice(
        page * GUILDS_PER_PAGE,
        (page + 1) * GUILDS_PER_PAGE
    );

    const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`Bot Guild Directory (${guilds.length})`)
        .setFooter({ text: `Page ${page + 1}/${pageCount} • VG Bot` })
        .setTimestamp();

    if (currentGuilds.length === 0) {
        embed.setDescription('The bot is currently not in any guilds.');
        return embed;
    }

    embed.addFields(currentGuilds.map((guild, index) => ({
        name: `${page * GUILDS_PER_PAGE + index + 1}. ${guild.name}`,
        value: [
            `Members: **${guild.members}**`,
            `ID: \`${guild.id}\``,
            guild.invite ? `[Join Server](${guild.invite})` : 'Invite unavailable'
        ].join(' • ')
    })));

    return embed;
}

function buildNavigationRow(page, pageCount, customIds, disabled = false) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(customIds.previous)
            .setLabel('Previous')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(disabled || page === 0),
        new ButtonBuilder()
            .setCustomId(customIds.next)
            .setLabel('Next')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(disabled || page >= pageCount - 1)
    );
}

export async function execute(interaction) {
    if (interaction.user.id !== process.env.OWNER_ID) {
        return interaction.reply({
            content: '❌ You are not authorized to use this command.',
            ephemeral: true
        });
    }

    await interaction.deferReply({ ephemeral: true });

    const client = interaction.client;
    const guilds = [...client.guilds.cache.values()]
        .sort((a, b) => a.name.localeCompare(b.name));
    const results = [];

    for (const guild of guilds) {
        let invite = null;

        try {
            const channel = guild.channels.cache.find((candidate) => {
                if (!candidate.isTextBased() || candidate.isThread()) return false;

                const permissions = candidate.permissionsFor(client.user);
                return permissions?.has([
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.CreateInstantInvite
                ]);
            });

            if (channel) {
                const createdInvite = await channel.createInvite({
                    maxAge: 604800,
                    maxUses: 0,
                    unique: true,
                    reason: 'Owner guild directory'
                });
                invite = createdInvite.url;
            }
        } catch (error) {
            console.error(`Could not create invite for ${guild.name}:`, error);
        }

        results.push({
            name: guild.name,
            id: guild.id,
            members: guild.memberCount,
            invite
        });
    }

    const pageCount = Math.max(1, Math.ceil(results.length / GUILDS_PER_PAGE));
    const customIds = {
        previous: `guilds_previous_${interaction.id}`,
        next: `guilds_next_${interaction.id}`
    };
    let page = 0;

    const components = pageCount > 1
        ? [buildNavigationRow(page, pageCount, customIds)]
        : [];

    const response = await interaction.editReply({
        embeds: [buildGuildPage(results, page, pageCount)],
        components
    });

    if (pageCount <= 1) return;

    const collector = response.createMessageComponentCollector({
        time: COLLECTOR_TIMEOUT,
        filter: (componentInteraction) =>
            componentInteraction.customId === customIds.previous ||
            componentInteraction.customId === customIds.next
    });

    collector.on('collect', async (componentInteraction) => {
        try {
            if (componentInteraction.user.id !== interaction.user.id) {
                await componentInteraction.reply({
                    content: 'Only the command user can use these buttons.',
                    ephemeral: true
                });
                return;
            }

            page += componentInteraction.customId === customIds.next ? 1 : -1;
            page = Math.max(0, Math.min(page, pageCount - 1));

            await componentInteraction.update({
                embeds: [buildGuildPage(results, page, pageCount)],
                components: [buildNavigationRow(page, pageCount, customIds)]
            });
        } catch (error) {
            console.error('Could not update the guild directory page:', error);
        }
    });

    collector.on('end', async () => {
        try {
            await interaction.editReply({
                components: [buildNavigationRow(page, pageCount, customIds, true)]
            });
        } catch (error) {
            console.error('Could not disable guild directory buttons:', error);
        }
    });
}
