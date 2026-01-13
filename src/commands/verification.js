import { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { isUserVerified } from '../storage/verifiedUsers.js';
import { generateToken } from '../storage/verificationTokens.js';

export const data = new SlashCommandBuilder()
  .setName('verify')
  .setDescription('Get a verification link to verify your account');

export async function execute(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const userId = interaction.user.id;
    const username = interaction.user.username;

    // Check if user is already verified
    if (isUserVerified(userId)) {
      const embed = new EmbedBuilder()
        .setColor('#57f287')
        .setTitle('✅ Already Verified')
        .setDescription('Your account is already verified!')
        .setTimestamp();

      return interaction.editReply({ embeds: [embed], ephemeral: true });
    }

    // Generate verification token
    const token = generateToken(userId, 10); // 10 minutes expiry
    
    // Get verification URL from environment
    const baseUrl = process.env.VERIFICATION_URL || 'http://bot.vgtournaments.games:9016';
    const verificationUrl = `${baseUrl}/verify?token=${token}&userId=${userId}`;

    const embed = new EmbedBuilder()
      .setColor('#0099ff')
      .setTitle('🔐 Account Verification')
      .setDescription('Click the button below to verify your Discord account via OAuth2.')
      .addFields(
        { name: '⏱️ Token Validity', value: '10 minutes', inline: true },
        { name: '👤 User', value: `${username} (${userId})`, inline: true }
      )
      .setFooter({ text: 'The link expires in 10 minutes' })
      .setTimestamp();

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setLabel('Verify Account')
          .setStyle(ButtonStyle.Link)
          .setURL(verificationUrl)
          .setEmoji('🔐')
      );

    await interaction.editReply({
      embeds: [embed],
      components: [row],
      ephemeral: true
    });

  } catch (error) {
    console.error('Verification command error:', error);
    await interaction.editReply({
      content: '❌ An error occurred while processing your verification request. Please try again later.',
      ephemeral: true
    });
  }
}
