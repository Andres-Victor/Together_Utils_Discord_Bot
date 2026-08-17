const { SlashCommandBuilder } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("mc_desuscribirme")
        .setDescription("Cancela tu suscripción a notificaciones de un servidor Minecraft")
        .addStringOption(option =>
            option
                .setName("ip")
                .setDescription("IP del servidor Minecraft (dejar vacío para cancelar todas)")
                .setRequired(false)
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
        const ip = interaction.options.getString("ip")?.trim();
        const port = interaction.options.getInteger("puerto") || 25565;

        try {
            if (ip) {
                // Cancelar suscripción específica
                const server = db.getMinecraftServer(ip, port);
                
                if (!server) {
                    return interaction.reply({
                        content: `❌ No se encontró el servidor **${ip}:${port}** en la base de datos.`,
                        ephemeral: true
                    });
                }

                const result = db.unsubscribeUserFromMinecraftServer(interaction.user.id, server.server_id);

                if (result.changes === 0) {
                    return interaction.reply({
                        content: `ℹ️ No estabas suscrito al servidor **${ip}:${port}**.`,
                        ephemeral: true
                    });
                }

                const embed = {
                    color: 0xFFAA00,
                    title: "✅ Suscripción Cancelada",
                    description: `Ya no recibirás notificaciones del servidor **${ip}:${port}**.`,
                    timestamp: new Date()
                };

                return interaction.reply({ embeds: [embed], ephemeral: true });
            }

            // Cancelar todas las suscripciones
            const subscriptions = db.getUserMinecraftSubscriptions(interaction.user.id);

            if (subscriptions.length === 0) {
                return interaction.reply({
                    content: "ℹ️ No tienes suscripciones a servidores Minecraft.",
                    ephemeral: true
                });
            }

            let deletedCount = 0;
            for (const sub of subscriptions) {
                const result = db.unsubscribeUserFromMinecraftServer(interaction.user.id, sub.server_id);
                if (result.changes > 0) deletedCount++;
            }

            const embed = {
                color: 0xFFAA00,
                title: "✅ Suscripciones Canceladas",
                description: `Se han cancelado **${deletedCount}** suscripción(es) a servidores Minecraft.`,
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });

        } catch (error) {
            console.error("[MC ERROR] Error al cancelar suscripción:", error);
            await interaction.reply({
                content: "❌ Hubo un error al cancelar tu suscripción.",
                ephemeral: true
            });
        }
    }
};
