const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("mc_verconfig")
        .setDescription("Muestra los servidores Minecraft configurados en este servidor")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        try {
            const subscriptions = db.getGuildMinecraftSubscriptions(interaction.guildId);

            if (subscriptions.length === 0) {
                return interaction.reply({
                    content: "❌ No hay servidores Minecraft configurados. Usa `/mc_configurar` para añadir uno.",
                    ephemeral: true
                });
            }

            const fields = subscriptions.map(sub => {
                const status = sub.is_online ? "🟢 Online" : "🔴 Offline";
                return {
                    name: `${sub.name || sub.ip}:${sub.port}`,
                    value: `Estado: ${status}\nJugadores: ${sub.last_player_count}/${sub.last_max_players}\nCanal: <#${sub.notification_channel_id}>\nRol: ${sub.role_id ? `<@&${sub.role_id}>` : "Ninguno"}`,
                    inline: true
                };
            });

            const embed = {
                color: 0x0099FF,
                title: `🎮 Servidores Minecraft Configurados (${subscriptions.length})`,
                fields: fields,
                footer: { text: "Usa /mc_eliminarconfig para remover un servidor" },
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });

        } catch (error) {
            console.error("[MC CONFIG] Error:", error);
            await interaction.reply({
                content: "❌ Hubo un error al obtener la configuración.",
                ephemeral: true
            });
        }
    }
};
