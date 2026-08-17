const { SlashCommandBuilder, ChannelType } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("desuscribirme")
        .setDescription("Cancela tu suscripción a notificaciones privadas")
        .addChannelOption(option =>
            option
                .setName("canal_voz")
                .setDescription("El canal del que quieres dejar de recibir notificaciones (dejar vacío para cancelar todas)")
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(false)
        ),

    async execute(interaction) {
        const voiceChannel = interaction.options.getChannel("canal_voz");

        try {
            if (voiceChannel) {
                const result = db.unsubscribeDM(interaction.user.id, interaction.guildId, voiceChannel.id);

                if (result.changes === 0) {
                    return interaction.reply({
                        content: `ℹ️ No estabas suscrito al canal <#${voiceChannel.id}>.`,
                        ephemeral: true
                    });
                }

                const embed = {
                    color: 0xFFAA00,
                    title: "✅ Suscripción Cancelada",
                    description: `Ya no recibirás notificaciones privadas del canal <#${voiceChannel.id}>.`,
                    timestamp: new Date()
                };

                return interaction.reply({ embeds: [embed], ephemeral: true });
            }

            const subscriptions = db.getDMSubscriptions(interaction.user.id, interaction.guildId);

            if (subscriptions.length === 0) {
                return interaction.reply({
                    content: "ℹ️ No tienes suscripciones activas en este servidor.",
                    ephemeral: true
                });
            }

            let deletedCount = 0;
            for (const sub of subscriptions) {
                const result = db.unsubscribeDM(interaction.user.id, interaction.guildId, sub.voice_channel_id);
                if (result.changes > 0) deletedCount++;
            }

            const embed = {
                color: 0xFFAA00,
                title: "✅ Suscripciones Canceladas",
                description: `Se han cancelado **${deletedCount}** suscripción(es). Ya no recibirás notificaciones privadas de este servidor.`,
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });

        } catch (error) {
            console.error("Error al cancelar suscripción:", error);
            await interaction.reply({
                content: "❌ Hubo un error al cancelar tu suscripción.",
                ephemeral: true
            });
        }
    }
};
