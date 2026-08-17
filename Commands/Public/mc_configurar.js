const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require("discord.js");
const db = require("../../Database/db");
const util = require('minecraft-server-util');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("mc_configurar")
        .setDescription("Configura notificaciones de un servidor Minecraft para este servidor")
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option
                .setName("ip")
                .setDescription("IP del servidor Minecraft")
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option
                .setName("puerto")
                .setDescription("Puerto del servidor")
                .setMinValue(1)
                .setMaxValue(65535)
                .setRequired(true)
        )
        .addChannelOption(option =>
            option
                .setName("canal")
                .setDescription("Canal donde se enviarán las notificaciones")
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true)
        )
        .addRoleOption(option =>
            option
                .setName("rol")
                .setDescription("Rol a mencionar (opcional)")
                .setRequired(false)
        ),

    async execute(interaction) {
        const ip = interaction.options.getString("ip").trim();
        const port = interaction.options.getInteger("puerto");
        const channel = interaction.options.getChannel("canal");
        const role = interaction.options.getRole("rol");

        await interaction.deferReply({ ephemeral: true });

        try {
            // Verificar conexión
            const result = await util.status(ip, port);

            // Guardar servidor
            const serverResult = db.addMinecraftServer(ip, port, result.motd?.clean || ip);
            
            // Configurar para el guild
            db.subscribeGuildToMinecraftServer(
                interaction.guildId,
                serverResult.server_id,
                channel.id,
                role?.id || null
            );

            // Actualizar estado
            db.updateMinecraftServerStatus(
                serverResult.server_id,
                result.players?.online || 0,
                result.players?.max || 0,
                result.players?.sample || [],
                result.motd?.clean || "",
                result.version?.name || "Unknown",
                true
            );

            const guildSubs = db.getGuildMinecraftSubscriptions(interaction.guildId);

            const embed = {
                color: 0x00AA00,
                title: "✅ Servidor Minecraft Configurado",
                description: `**${result.motd?.clean || ip}**`,
                fields: [
                    { name: "📍 IP:Puerto", value: `\`${ip}:${port}\``, inline: true },
                    { name: "🔧 Versión", value: result.version?.name || "Desconocida", inline: true },
                    { name: "👥 Jugadores", value: `${result.players?.online || 0}/${result.players?.max || 0}`, inline: true },
                    { name: "📢 Canal de notificaciones", value: `<#${channel.id}>`, inline: false },
                    { name: "🏷️ Rol a mencionar", value: role ? `<@&${role.id}>` : "Ninguno", inline: true },
                    { name: "⏱️ Heartbeat", value: "Cada 5 minutos", inline: true },
                    { name: "📊 Servidores configurados", value: `${guildSubs.length}`, inline: true }
                ],
                timestamp: new Date()
            };

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error("[MC CONFIG] Error:", error);
            await interaction.editReply({
                content: `❌ No se pudo conectar a **${ip}:${port}**. Verifica la IP y puerto, y que el servidor esté online.`
            });
        }
    }
};
