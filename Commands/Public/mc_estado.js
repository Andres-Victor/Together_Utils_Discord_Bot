const { SlashCommandBuilder } = require("discord.js");
const util = require('minecraft-server-util');

module.exports = {
    data: new SlashCommandBuilder()
        .setName("mc_estado")
        .setDescription("Obtiene el estado actual de un servidor Minecraft")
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

        await interaction.deferReply({ ephemeral: false });

        try {
            const result = await util.status(ip, port);

            const players = result.players || {};
            const sample = players.sample || [];
            const extraPlayers = players.online > sample.length ? players.online - sample.length : 0;

            // Formatear lista de jugadores
            let playerList = "Ninguno";
            if (sample.length > 0) {
                playerList = sample.map(p => `• ${p.name}`).join('\n');
                if (extraPlayers > 0) {
                    playerList += `\n*...y ${extraPlayers} jugador(es) más*`;
                }
            }

            const embed = {
                color: 0x00AA00,
                title: "🎮 Estado del Servidor Minecraft",
                description: `**${result.motd?.clean || ip}**`,
                fields: [
                    { name: "📍 IP:Puerto", value: `\`${ip}:${port}\``, inline: true },
                    { name: "🔧 Versión", value: result.version?.name || "Desconocida", inline: true },
                    { name: "📶 Estado", value: "🟢 Online", inline: true },
                    { name: "👥 Jugadores", value: `${players.online || 0}/${players.max || 0}`, inline: true },
                    { name: "⏱️ Latencia", value: `${result.roundTripLatency || '?'}ms`, inline: true },
                    { name: `📝 Jugadores Conectados (${Math.min(sample.length, 11)} mostrados)`, value: playerList || "Ninguno", inline: false }
                ],
                thumbnail: {
                    url: `https://api.mcsrvstat.us/icon/${ip}:${port}`
                },
                footer: { text: `Consultado por ${interaction.user.tag}` },
                timestamp: new Date()
            };

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error("[MC ESTADO] Error:", error);
            
            const embed = {
                color: 0xFF0000,
                title: "❌ Servidor No Disponible",
                description: `No se pudo conectar a **${ip}:${port}**`,
                fields: [
                    { name: "Posibles causas", value: "• El servidor está offline\n• La IP/puerto son incorrectos\n• El servidor no responde a consultas de estado" }
                ],
                timestamp: new Date()
            };

            await interaction.editReply({ embeds: [embed] });
        }
    }
};
