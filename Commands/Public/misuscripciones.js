const { SlashCommandBuilder } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("misuscripciones")
        .setDescription("Muestra tus suscripciones a notificaciones privadas en este servidor"),

    async execute(interaction) {
        try {
            const subscriptions = db.getDMSubscriptions(interaction.user.id, interaction.guildId);

            if (subscriptions.length === 0) {
                return interaction.reply({
                    content: "ℹ️ No tienes suscripciones activas en este servidor. Usa `/suscribirme` para suscribirte a un canal de voz.",
                    ephemeral: true
                });
            }

            const configs = db.getConfigsByGuild(interaction.guildId);
            const configMap = new Map(configs.map(c => [c.voice_channel_id, c]));

            const fields = subscriptions.map(sub => {
                const config = configMap.get(sub.voice_channel_id);
                const isActive = config ? "✅ Activo" : "⚠️ Canal desconfigurado";
                return {
                    name: `Canal: <#${sub.voice_channel_id}>`,
                    value: `Estado: ${isActive}\nSuscrito: ${new Date(sub.subscribed_at).toLocaleDateString("es-ES")}`,
                    inline: true
                };
            });

            const embed = {
                color: 0x0099FF,
                title: `🔔 Tus Suscripciones (${subscriptions.length})`,
                description: `Estás suscrito a notificaciones privadas de estos canales en **${interaction.guild.name}**:`,
                fields: fields,
                footer: { text: "Usa /desuscribirme para cancelar una suscripción" },
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });

        } catch (error) {
            console.error("Error al obtener suscripciones:", error);
            await interaction.reply({
                content: "❌ Hubo un error al obtener tus suscripciones.",
                ephemeral: true
            });
        }
    }
};
