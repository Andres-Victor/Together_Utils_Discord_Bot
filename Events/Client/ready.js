const db = require('../../Database/db');

module.exports = {
    name: "ready",
    once: true,
    execute(client){
        console.log(`¡Cliente iniciado exitosamente con el tag ${client.user.tag}!`);
        
        // Estadísticas de canales de voz
        const configs = db.getAllConfigs();
        const guildCount = new Set(configs.map(c => c.guild_id)).size;
        console.log(`📊 Canales de voz: ${configs.length} canal(es) en ${guildCount} servidor(es)`);
        
        // Estadísticas de Minecraft
        const mcServers = db.getAllMinecraftServers();
        console.log(`🎮 Minecraft: ${mcServers.length} servidor(es) registrado(s)`);
        
        // Limpieza
        const cleared = db.clearOldCooldowns(24);
        console.log(`🧹 Cooldowns antiguos limpiados: ${cleared.changes} registro(s)`);
        
        // Iniciar heartbeat de Minecraft
        if (client.minecraftHeartbeat) {
            client.minecraftHeartbeat.start();
        }
        
        const { loadCommands } = require('../../Handlers/commandHandler')
        loadCommands(client);
    },
};
