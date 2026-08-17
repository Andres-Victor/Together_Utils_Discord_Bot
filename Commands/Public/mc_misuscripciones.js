const { SlashCommandBuilder } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("mc_misuscripciones")
        .setDescription("Muestra tus suscripciones a servidores Minecraft"),

    async execute(interaction) {
        try {
            const subscriptions = db.getUserMinecraftSubscriptions(interaction.user.id);

            if (subscriptions.length === 0) {
                return interaction.reply({
                    content: "ℹ️ No tienes suscripciones a servidores Minecraft. Usa `/mc_suscribirme` para suscribirte.",
                    ephemeral: true
                });
            }

            const fields = subscriptions.map(sub => {
                const status = sub.is_online ? "🟢 Online" : "🔴 Offline";
                return {
                    name: `${sub.name || sub.ip}:${sub.port}`,
                    value: `Estado: ${status}\nJugadores: ${sub.last_player_count}/${sub.last_max_players}\nSuscrito: ${new Date(sub.subscribed_at).toLocaleDateString("es-ES")}`,
                    inline: true
                };
            });

            const embed = {
                color: 0x0099FF,
                title: `🎮 Tus Suscripciones Minecraft (${subscriptions.length})`,
                description: "Estás suscrito a notificaciones de estos servidores:",
                fields: fields,
                footer: { text: "Usa /mc_desuscribirme para cancelar una suscripción" },
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });

        } catch (error) {
            console.error("[MC ERROR] Error al obtener suscripciones:", error);
            await interaction.reply({
                content: "❌ Hubo un error al obtener tus suscripciones.",
                ephemeral: true
            });
        }
    }
};
