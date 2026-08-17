const util = require('minecraft-server-util');
const db = require('../Database/db');

const HEARTBEAT_INTERVAL = 2 * 60 * 1000;

class MinecraftHeartbeat {
    constructor(client) {
        this.client = client;
        this.isRunning = false;
        this.timer = null;
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        
        console.log('[MC HEARTBEAT] Iniciando monitorización de servidores Minecraft...');
        
        // Ejecutar inmediatamente y luego cada 5 minutos
        this.checkAllServers();
        this.timer = setInterval(() => this.checkAllServers(), HEARTBEAT_INTERVAL);
    }

    stop() {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.isRunning = false;
        console.log('[MC HEARTBEAT] Monitorización detenida.');
    }

    async checkAllServers() {
        const servers = db.getAllMinecraftServers();
        
        if (servers.length === 0) {
            console.log('[MC HEARTBEAT] No hay servidores configurados.');
            return;
        }

        console.log(`[MC HEARTBEAT] Verificando ${servers.length} servidor(es)...`);

        for (const server of servers) {
            await this.checkServer(server);
            // Pequeña pausa entre servidores para no saturar
            await new Promise(r => setTimeout(r, 1000));
        }

        console.log('[MC HEARTBEAT] Verificación completada.');
    }

    async checkServer(server) {
        try {
            const result = await util.status(server.ip, server.port);
            
            const currentPlayers = result.players?.online || 0;
            const currentSample = result.players?.sample || [];
            const currentSampleNames = new Set(currentSample.map(p => p.name.toLowerCase()));
            
            // Obtener jugadores anteriores
            const previousSample = server.last_sample ? JSON.parse(server.last_sample) : [];
            const previousSampleNames = new Set(previousSample.map(p => p.name.toLowerCase()));
            
            // Detectar nuevos jugadores
            const newPlayers = currentSample.filter(p => !previousSampleNames.has(p.name.toLowerCase()));
            
            // Si hay nuevos jugadores o el contador aumentó, notificar
            const playerCountIncreased = currentPlayers > server.last_player_count;
            const hasNewPlayers = newPlayers.length > 0;
            
            if ((playerCountIncreased || hasNewPlayers) && currentPlayers > 0) {
                await this.notifyJoin(server, result, newPlayers, currentSample);
            }
            
            // Actualizar estado en DB
            db.updateMinecraftServerStatus(
                server.server_id,
                currentPlayers,
                result.players?.max || 0,
                currentSample,
                result.motd?.clean || "",
                result.version?.name || "Unknown",
                true
            );
            
        } catch (error) {
            console.error(`[MC HEARTBEAT] Error al verificar ${server.ip}:${server.port}:`, error.message);
            
            // Marcar como offline
            db.updateMinecraftServerStatus(
                server.server_id,
                0,
                server.last_max_players || 0,
                [],
                server.last_motd || "",
                server.last_version || "Unknown",
                false
            );
        }
    }

    async notifyJoin(server, result, newPlayers, currentSample) {
        const serverName = server.ip;
        const players = result.players || {};
        const sample = currentSample || [];
        const extraPlayers = players.online > sample.length ? players.online - sample.length : 0;
        
        // Formatear lista de jugadores
        let playerList = "";
        if (sample.length > 0) {
            playerList = sample.map(p => `• ${p.name}`).join('\n');
            if (extraPlayers > 0) {
                playerList += `\n*...y ${extraPlayers} jugador(es) más*`;
            }
        }

        // Notificar a guilds suscritos
        const guildSubs = db.getAllGuildSubscriptionsForServer(server.server_id);
        
        for (const sub of guildSubs) {
            try {
                const channel = await this.client.channels.fetch(sub.notification_channel_id).catch(() => null);
                if (!channel) continue;

                const isNewJoin = newPlayers.length > 0;
                const joinText = isNewJoin 
                    ? `**${newPlayers[0].name}** se ha conectado` 
                    : `Un jugador se ha conectado`;

                const embed = {
                    color: 0x00AA00,
                    title: "🎮 Nuevo Jugador en Minecraft",
                    description: `${joinText} a **${serverName}**`,
                    fields: [
                        { name: "👥 Jugadores Totales", value: `${players.online}/${players.max}`, inline: true },
                        { name: "🔧 Versión", value: result.version?.name || "Desconocida", inline: true },
                        { name: `📝 Jugadores Conectados (${sample.length} mostrados)`, value: playerList || "Ninguno", inline: false }
                    ],
                    thumbnail: {
                        url: `https://api.mcsrvstat.us/icon/${server.ip}:${server.port}`
                    },
                    footer: { text: `Servidor: ${server.ip}:${server.port} • Heartbeat: 5min` },
                    timestamp: new Date()
                };

                const content = sub.role_id ? `<@&${sub.role_id}>` : null;
                
                await channel.send({
                    content: content,
                    embeds: [embed],
                    allowedMentions: sub.role_id ? { roles: [sub.role_id] } : undefined
                });

            } catch (error) {
                console.error(`[MC NOTIFY] Error al notificar a guild ${sub.guild_id}:`, error.message);
            }
        }

        // Notificar a usuarios suscritos por DM
        const userSubs = db.getAllUserSubscriptionsForServer(server.server_id);
        
        for (const sub of userSubs) {
            try {
                const user = await this.client.users.fetch(sub.user_id);
                
                const isNewJoin = newPlayers.length > 0;
                const joinText = isNewJoin 
                    ? `**${newPlayers[0].name}** se ha conectado` 
                    : `Un jugador se ha conectado`;

                const embed = {
                    color: 0x5865F2,
                    title: "🔔 Notificación Minecraft",
                    description: `${joinText} a **${serverName}**`,
                    fields: [
                        { name: "👥 Jugadores Totales", value: `${players.online}/${players.max}`, inline: true },
                        { name: "🔧 Versión", value: result.version?.name || "Desconocida", inline: true },
                        { name: `📝 Jugadores Conectados (${sample.length} mostrados)`, value: playerList || "Ninguno", inline: false }
                    ],
                    thumbnail: {
                        url: `https://api.mcsrvstat.us/icon/${server.ip}:${server.port}`
                    },
                    footer: { text: `Heartbeat: 5min • Para cancelar: /mc_desuscribirme` },
                    timestamp: new Date()
                };

                await user.send({ embeds: [embed] });

            } catch (error) {
                console.error(`[MC NOTIFY] Error al enviar DM a ${sub.user_id}:`, error.message);
            }
        }

        console.log(`[MC NOTIFY] Notificación enviada para ${serverName} - ${players.online} jugadores`);
    }
}

module.exports = MinecraftHeartbeat;
