const { SlashCommandBuilder } = require("discord.js");
const db = require("../../Database/db");
const util = require('minecraft-server-util');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("mc_suscribirme")
        .setDescription("Suscríbete a notificaciones de un servidor Minecraft por MD")
        .addStringOption(option =>
            option
                .setName("ip")
                .setDescription("IP del servidor Minecraft")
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

        await interaction.deferReply({ ephemeral: true });

        try {
            // Verificar que el servidor existe/responde
            const result = await util.status(ip, port);

            // Guardar o actualizar servidor en DB
            const serverResult = db.addMinecraftServer(ip, port, result.motd?.clean || ip);
            
            // Suscribir usuario
            const subResult = db.subscribeUserToMinecraftServer(interaction.user.id, serverResult.server_id);

            if (subResult.changes === 0) {
                return interaction.editReply({
                    content: `ℹ️ Ya estás suscrito a las notificaciones del servidor **${ip}:${port}**.`
                });
            }

            // Actualizar estado inicial
            db.updateMinecraftServerStatus(
                serverResult.server_id,
                result.players?.online || 0,
                result.players?.max || 0,
                result.players?.sample || [],
                result.motd?.clean || "",
                result.version?.name || "Unknown",
                true
            );

            const embed = {
                color: 0x00AA00,
                title: "✅ Suscripción Exitosa - Minecraft",
                description: `Te has suscrito a notificaciones del servidor **${ip}:${port}**`,
                fields: [
                    { name: "Nombre", value: result.motd?.clean || "Desconocido", inline: true },
                    { name: "Versión", value: result.version?.name || "Desconocida", inline: true },
                    { name: "Jugadores", value: `${result.players?.online || 0}/${result.players?.max || 0}`, inline: true },
                    { name: "Notificaciones", value: "Recibirás un MD cuando alguien se conecte al servidor", inline: false },
                    { name: "Heartbeat", value: "El servidor se verifica cada 5 minutos", inline: false }
                ],
                timestamp: new Date()
            };

            await interaction.editReply({ embeds: [embed] });

            // Confirmación por DM
            try {
                const dmEmbed = {
                    color: 0x00AA00,
                    title: "🔔 Suscripción Minecraft Confirmada",
                    description: `Te has suscrito a **${ip}:${port}**`,
                    fields: [
                        { name: "¿Qué recibirás?", value: "Un mensaje privado cada vez que se detecte un nuevo jugador conectado al servidor" },
                        { name: "Frecuencia", value: "Verificación cada 5 minutos" },
                        { name: "Para cancelar", value: `Usa \`/mc_desuscribirme ip:${ip} puerto:${port}\`` }
                    ],
                    timestamp: new Date()
                };
                await interaction.user.send({ embeds: [dmEmbed] });
            } catch (dmError) {
                console.log(`[MC DM] No se pudo enviar confirmación a ${interaction.user.tag}`);
            }

        } catch (error) {
            console.error("[MC ERROR] Error al suscribir:", error);
            await interaction.editReply({
                content: `❌ No se pudo conectar al servidor **${ip}:${port}**. Verifica que la IP y puerto sean correctos y que el servidor esté online.`
            });
        }
    }
};
