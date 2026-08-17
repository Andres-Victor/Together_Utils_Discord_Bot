const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("configurar")
        .setDescription("Configura el canal de voz a observar y el rol a mencionar")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addChannelOption(option =>
            option
                .setName("canal_voz")
                .setDescription("El canal de voz a observar")
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(true)
        )
        .addRoleOption(option =>
            option
                .setName("rol")
                .setDescription("El rol que se mencionará cuando alguien se una (opcional)")
                .setRequired(false)
        )
        .addChannelOption(option =>
            option
                .setName("canal_notificacion")
                .setDescription("Canal donde se enviarán las notificaciones (opcional, por defecto canal de sistema)")
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(false)
        ),

    async execute(interaction) {
        const voiceChannel = interaction.options.getChannel("canal_voz");
        const role = interaction.options.getRole("rol");
        const notificationChannel = interaction.options.getChannel("canal_notificacion");

        try {
            db.setConfig(
                interaction.guildId,
                voiceChannel.id,
                notificationChannel?.id || null,
                role?.id || null
            );

            const existingConfigs = db.getConfigsByGuild(interaction.guildId);

            const embed = {
                color: 0x00FF00,
                title: "✅ Configuración Guardada",
                fields: [
                    { name: "Canal de voz observado", value: `<#${voiceChannel.id}>`, inline: true },
                    { name: "Rol a mencionar", value: role ? `<@&${role.id}>` : "Ninguno (solo DM)", inline: true },
                    { name: "Canal de notificaciones", value: notificationChannel ? `<#${notificationChannel.id}>` : "Canal de sistema por defecto", inline: false },
                    { name: "Cooldown anti-spam", value: "40 minutos por usuario", inline: true },
                    { name: "Canales configurados en este servidor", value: `${existingConfigs.length}`, inline: true }
                ],
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });
        } catch (error) {
            console.error("Error al guardar configuración:", error);
            await interaction.reply({
                content: "❌ Hubo un error al guardar la configuración.",
                ephemeral: true
            });
        }
    }
};
