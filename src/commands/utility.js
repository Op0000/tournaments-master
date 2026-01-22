
import {
  SlashCommandBuilder,
  EmbedBuilder,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("utility")
  .setDescription("🔧 Utility commands")
  .addSubcommand(s =>
    s.setName("ping")
      .setDescription("Check bot latency")
  )
  .addSubcommand(s =>
    s.setName("calculator")
      .setDescription("Simple calculator")
      .addStringOption(o =>
        o.setName("expression")
          .setDescription("Math expression (e.g., 2+2, 100-50)")
          .setRequired(true)
      )
  )
  .addSubcommand(s =>
    s.setName("avatar")
      .setDescription("Get user avatar")
      .addUserOption(o =>
        o.setName("user")
          .setDescription("User to get avatar for (default: yourself)")
      )
  )
  .addSubcommand(s =>
    s.setName("translate")
      .setDescription("Simple text rotation (ROT13)")
      .addStringOption(o =>
        o.setName("text")
          .setDescription("Text to encode")
          .setRequired(true)
      )
  )
  .addSubcommand(s =>
    s.setName("status")
      .setDescription("Bot Current Status")
    );

function rot13(str) {
  return str.replace(/[a-zA-Z]/g, function (c) {
    return String.fromCharCode(
      (c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26
    );
  });
}

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  const embed = new EmbedBuilder()
    .setFooter({ name: "By using our services, you acknowledge that you have read and agree to our Terms of Service."})
    .setAuthor({ name: "🔧 Utilities" });

  /*-----------STATUS-----------*/
  
  /* ---------- PING ---------- */
  if (sub === "ping") {
    const ping = interaction.client.ws.ping;
    const latency = Date.now() - interaction.createdTimestamp;

    let status = "🟢";
    if (ping > 100) status = "🟡";
    if (ping > 200) status = "🔴";

    embed
      .setTitle("🏓 Ping")
      .setColor(0x5865f2)
      .addFields(
        { name: "API Latency", value: `${ping}ms`, inline: true },
        { name: "Response Time", value: `${latency}ms`, inline: true },
        { name: "Status", value: `${status} ${ping < 150 ? "Good" : ping < 200 ? "Moderate" : "High"}`, inline: true }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }

  /* ---------- CALCULATOR ---------- */
  if (sub === "calculator") {
    let expression = interaction.options.getString("expression");

    // Security: only allow numbers, basic operators, and parentheses
    if (!/^[\d+\-*/(). ]*$/.test(expression)) {
      return interaction.reply({
        content: "❌ Invalid expression. Only numbers and operators (+, -, *, /) are allowed.",
        ephemeral: true,
      });
    }

    try {
      // eslint-disable-next-line no-eval
      const result = eval(expression);

      if (!isFinite(result)) {
        return interaction.reply({
          content: "❌ Invalid calculation result.",
          ephemeral: true,
        });
      }

      embed
        .setTitle("🧮 Calculator")
        .setColor(0x57f287)
        .addFields(
          { name: "Expression", value: `\`${expression}\``, inline: true },
          { name: "Result", value: `\`${result}\``, inline: true }
        )
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      return interaction.reply({
        content: "❌ Invalid expression. Check your syntax.",
        ephemeral: true,
      });
    }
  }

  /* ---------- AVATAR ---------- */
  if (sub === "avatar") {
    const user = interaction.options.getUser("user") || interaction.user;
    const avatarUrl = user.displayAvatarURL({ size: 1024, dynamic: true });

    embed
      .setTitle(`👤 ${user.tag}`)
      .setColor(0x5865f2)
      .setImage(avatarUrl)
      .addFields(
        { name: "User ID", value: user.id, inline: true },
        { name: "Avatar URL", value: `[Click here](${avatarUrl})`, inline: true }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }

  /* ---------- TRANSLATE (ROT13) ---------- */
  if (sub === "translate") {
    const text = interaction.options.getString("text");
    const encoded = rot13(text);

    embed
      .setTitle("🔤 ROT13 Encode")
      .setColor(0x5865f2)
      .addFields(
        { name: "Original", value: `\`${text}\``, inline: false },
        { name: "Encoded", value: `\`${encoded}\``, inline: false }
      )
      .setTimestamp();

    return interaction.reply({ embeds: [embed] });
  }
}
