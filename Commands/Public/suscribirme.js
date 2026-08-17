const { SlashCommandBuilder, ChannelType } = require("discord.js");
const db = require("../../Database/db");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("suscribirme")
        .setDescription("Suscríbete a recibir notificaciones privadas cuando alguien se una a un canal de voz")
        .addChannelOption(option =>
            option
                .setName("canal_voz")
                .setDescription("El canal de voz del que quieres recibir notificaciones")
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(true)
        ),

    async execute(interaction) {
        const voiceChannel = interaction.options.getChannel("canal_voz");

        try {
            const config = db.getConfig(interaction.guildId, voiceChannel.id);

            if (!config) {
                return interaction.reply({
                    content: `❌ El canal <#${voiceChannel.id}> no está configurado para notificaciones. Pide a un administrador que lo configure primero con \`/configurar\`.`,
                    ephemeral: true
                });
            }

            const result = db.subscribeDM(interaction.user.id, interaction.guildId, voiceChannel.id);

            if (result.changes === 0) {
                return interaction.reply({
                    content: `ℹ️ Ya estás suscrito a las notificaciones del canal <#${voiceChannel.id}>.`,
                    ephemeral: true
                });
            }

            const embed = {
                color: 0x00FF00,
                title: "✅ Suscripción Exitosa",
                description: `Ahora recibirás notificaciones privadas cuando alguien se una al canal <#${voiceChannel.id}>.`,
                fields: [
                    { name: "Nota", value: "Las notificaciones privadas también respetan el cooldown de 40 minutos por usuario.", inline: false }
                ],
                timestamp: new Date()
            };

            await interaction.reply({ embeds: [embed], ephemeral: true });

            try {
                const dmEmbed = {
                    color: 0x0099FF,
                    title: "🔔 Suscripción Confirmada",
                    description: `Te has suscrito a notificaciones del canal **${voiceChannel.name}** en **${interaction.guild.name}**.`,
                    fields: [
                        { name: "¿Cómo funciona?", value: "Recibirás un mensaje privado cada vez que alguien se una a ese canal de voz (con cooldown de 40 minutos por persona)." },
                        { name: "Para cancelar", value: `Usa \`/desuscribirme canal_voz:${voiceChannel.name}\` en el servidor.` }
                    ],
                    timestamp: new Date()
                };
                await interaction.user.send({ embeds: [dmEmbed] });
            } catch (dmError) {
                console.log(`No se pudo enviar DM de confirmación a ${interaction.user.tag}`);
            }

        } catch (error) {
            console.error("Error al suscribir:", error);
            await interaction.reply({
                content: "❌ Hubo un error al procesar tu suscripción.",
                ephemeral: true
            });
        }
    }
};
