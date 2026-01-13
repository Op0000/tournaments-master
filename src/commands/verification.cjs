const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const axios = require('axios');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('verify')
    .setDescription('Get a verification link to verify your account'),
  async execute(interaction) {
    try {
      // Defer the reply since we're making an external request
      await interaction.deferReply({ ephemeral: true });

      const userId = interaction.user.id;
      const serverUrl = process.env.SERVER_URL || 'http://localhost:3000';
      
      // Request verification from server - token will be generated server-side
      const response = await axios.post(`${serverUrl}/verify`, {
        userId: userId,
        username: interaction.user.username,
        discriminator: interaction.user.discriminator
      });

      if (!response.data.success) {
        return interaction.editReply({
          content: '❌ Failed to generate verification link. Please try again later.',
          ephemeral: true
        });
      }

      // Use static /verify endpoint - server generates token internally
      const verificationUrl = `${serverUrl}/verify`;

      const embed = new EmbedBuilder()
        .setColor('#0099ff')
        .setTitle('Account Verification')
        .setDescription('Click the button below to verify your account')
        .addFields(
          { name: 'Verification URL', value: verificationUrl }
        )
        .setFooter({ text: 'This link will verify your Discord account' })
        .setTimestamp();

      await interaction.editReply({
        embeds: [embed],
        components: [
          {
            type: 1,
            components: [
              {
                type: 2,
                label: 'Verify Account',
                style: 5,
                url: verificationUrl
              }
            ]
          }
        ],
        ephemeral: true
      });

    } catch (error) {
      console.error('Verification command error:', error);
      await interaction.editReply({
        content: '❌ An error occurred while processing your verification request.',
        ephemeral: true
      });
    }
  }
};
