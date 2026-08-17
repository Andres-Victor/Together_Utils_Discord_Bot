const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("eliminarconfig")
        .setDescription("Elimina la configuración de un canal específico o todo el servidor")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option =>
            option
                .setName("canal_voz")
                .setDescription("Canal específico a eliminar (dejar vacío para eliminar TODAS las configuraciones)")
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(false)
        ),

    async execute(interaction) {
        try {
            const specificChannel = interaction.options.getChannel("canal_voz");

            if (specificChannel) {
                const config = db.getConfig(interaction.guildId, specificChannel.id);

                if (!config) {
                    return interaction.reply({
                        content: `❌ No hay configuración para el canal <#${specificChannel.id}>.`,
                        ephemeral: true
                    });
                }

                db.deleteConfig(interaction.guildId, specificChannel.id);

                const remainingConfigs = db.getConfigsByGuild(interaction.guildId);

                const embed = {
                    color: 0xFFAA00,
                    title: "🗑️ Configuración Eliminada",
                    description: `La configuración para el canal <#${specificChannel.id}> ha sido eliminada.`,
                    fields: [
                        { name: "Canales restantes", value: `${remainingConfigs.length}`, inline: true }
                    ],
                    timestamp: new Date()
                };

                return interaction.reply({ embeds: [embed], ephemeral: true });
            }

            const configs = db.getConfigsByGuild(interaction.guildId);

            if (configs.length === 0) {
                return interaction.reply({
                    content: "❌ No hay configuraciones guardadas para este servidor.",
                    ephemeral: true
                });
            }

            db.deleteAllConfigs(interaction.guildId);

            const embed = {
                color: 0xFF0000,
                title: "🗑️ Configuraciones Eliminadas",
                description: `Se han eliminado **${configs.length}** configuración(es). El bot ya no enviará notificaciones para este servidor.`,
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });
        } catch (error) {
            console.error("Error al eliminar configuración:", error);
            await interaction.reply({
                content: "❌ Hubo un error al eliminar la configuración.",
                ephemeral: true
            });
        }
    }
};
