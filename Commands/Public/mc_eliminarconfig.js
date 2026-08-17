const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("mc_eliminarconfig")
        .setDescription("Elimina la configuración de un servidor Minecraft")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option
                .setName("ip")
                .setDescription("IP del servidor a eliminar")
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option
                .setName("puerto")
                .setDescription("Puerto del servidor (por defecto: 25565)")
                .setMinValue(1)
                .setMaxValue(65535)
                .setRequired(false)
        ),

    async execute(interaction) {
        const ip = interaction.options.getString("ip").trim();
        const port = interaction.options.getInteger("puerto") || 25565;

        try {
            const server = db.getMinecraftServer(ip, port);

            if (!server) {
                return interaction.reply({
                    content: `❌ No se encontró el servidor **${ip}:${port}**.`,
                    ephemeral: true
                });
            }

            const result = db.unsubscribeGuildFromMinecraftServer(interaction.guildId, server.server_id);

            if (result.changes === 0) {
                return interaction.reply({
                    content: `ℹ️ Este servidor no estaba configurado en este Discord.`,
                    ephemeral: true
                });
            }

            const remaining = db.getGuildMinecraftSubscriptions(interaction.guildId);

            const embed = {
                color: 0xFFAA00,
                title: "🗑️ Servidor Eliminado",
                description: `Se ha eliminado **${ip}:${port}** de las notificaciones.`,
                fields: [
                    { name: "Servidores restantes", value: `${remaining.length}`, inline: true }
                ],
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });

        } catch (error) {
            console.error("[MC CONFIG] Error:", error);
            await interaction.reply({
                content: "❌ Hubo un error al eliminar la configuración.",
                ephemeral: true
            });
        }
    }
};
