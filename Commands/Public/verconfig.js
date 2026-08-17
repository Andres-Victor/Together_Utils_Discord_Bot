const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("verconfig")
        .setDescription("Muestra la configuración actual del servidor")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option =>
            option
                .setName("canal_voz")
                .setDescription("Ver configuración específica de un canal (opcional)")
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

                const dmSubscribers = db.getDMSubscribersForChannel(interaction.guildId, specificChannel.id);

                const embed = {
                    color: 0x0099FF,
                    title: "⚙️ Configuración del Canal",
                    fields: [
                        { name: "Canal de voz", value: `<#${config.voice_channel_id}>`, inline: true },
                        { name: "Rol a mencionar", value: config.role_id ? `<@&${config.role_id}>` : "Ninguno", inline: true },
                        { name: "Canal de notificaciones", value: config.notification_channel_id ? `<#${config.notification_channel_id}>` : "Canal de sistema por defecto", inline: false },
                        { name: "Suscriptores a DM", value: `${dmSubscribers.length} usuario(s)`, inline: true },
                        { name: "Configurado el", value: new Date(config.created_at).toLocaleString("es-ES"), inline: true }
                    ],
                    timestamp: new Date()
                };

                return interaction.reply({ embeds: [embed], ephemeral: true });
            }

            const configs = db.getConfigsByGuild(interaction.guildId);

            if (configs.length === 0) {
                return interaction.reply({
                    content: "❌ No hay configuraciones guardadas para este servidor. Usa `/configurar` para configurar el bot.",
                    ephemeral: true
                });
            }

            const fields = configs.map(config => {
                const dmSubscribers = db.getDMSubscribersForChannel(interaction.guildId, config.voice_channel_id);
                return {
                    name: `Canal: <#${config.voice_channel_id}>`,
                    value: `Rol: ${config.role_id ? `<@&${config.role_id}>` : "Ninguno"}\nNotif: ${config.notification_channel_id ? `<#${config.notification_channel_id}>` : "Default"}\nDMs: ${dmSubscribers.length} suscriptor(es)`,
                    inline: true
                };
            });

            const embed = {
                color: 0x0099FF,
                title: `⚙️ Configuraciones del Servidor (${configs.length} canal(es))`,
                fields: fields,
                footer: { text: "Usa /verconfig canal_voz:#canal para ver detalles específicos" },
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });
        } catch (error) {
            console.error("Error al obtener configuración:", error);
            await interaction.reply({
                content: "❌ Hubo un error al obtener la configuración.",
                ephemeral: true
            });
        }
    }
};
