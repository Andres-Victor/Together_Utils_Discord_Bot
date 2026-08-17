const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(process.cwd(), 'bot_data.db');
const db = new Database(dbPath);

db.exec(`
    -- Tablas de canales de voz (existentes)
    CREATE TABLE IF NOT EXISTS configs (
        guild_id TEXT NOT NULL,
        voice_channel_id TEXT NOT NULL,
        notification_channel_id TEXT,
        role_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (guild_id, voice_channel_id)
    );
    
    CREATE INDEX IF NOT EXISTS idx_configs_guild 
    ON configs(guild_id);
    
    CREATE TABLE IF NOT EXISTS dm_subscriptions (
        user_id TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        voice_channel_id TEXT NOT NULL,
        subscribed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, guild_id, voice_channel_id)
    );
    
    CREATE INDEX IF NOT EXISTS idx_dm_subs_channel 
    ON dm_subscriptions(guild_id, voice_channel_id);
    
    CREATE TABLE IF NOT EXISTS cooldowns (
        user_id TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        voice_channel_id TEXT NOT NULL,
        last_notification INTEGER NOT NULL,
        PRIMARY KEY (user_id, guild_id, voice_channel_id)
    );
    
    CREATE INDEX IF NOT EXISTS idx_cooldowns_user_guild 
    ON cooldowns(user_id, guild_id, voice_channel_id);
    
    -- Tablas de servidores Minecraft (nuevas)
    CREATE TABLE IF NOT EXISTS minecraft_servers (
        server_id INTEGER PRIMARY KEY AUTOINCREMENT,
        ip TEXT NOT NULL,
        port INTEGER NOT NULL DEFAULT 25565,
        name TEXT,
        last_player_count INTEGER DEFAULT 0,
        last_max_players INTEGER DEFAULT 0,
        last_sample TEXT,
        last_motd TEXT,
        last_version TEXT,
        last_check INTEGER,
        is_online INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(ip, port)
    );
    
    CREATE INDEX IF NOT EXISTS idx_mc_servers_ip_port 
    ON minecraft_servers(ip, port);
    
    CREATE TABLE IF NOT EXISTS minecraft_guild_subscriptions (
        guild_id TEXT NOT NULL,
        server_id INTEGER NOT NULL,
        notification_channel_id TEXT NOT NULL,
        role_id TEXT,
        notify_on_join INTEGER DEFAULT 1,
        subscribed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (guild_id, server_id),
        FOREIGN KEY (server_id) REFERENCES minecraft_servers(server_id) ON DELETE CASCADE
    );
    
    CREATE INDEX IF NOT EXISTS idx_mc_guild_subs_server 
    ON minecraft_guild_subscriptions(server_id);
    
    CREATE TABLE IF NOT EXISTS minecraft_user_subscriptions (
        user_id TEXT NOT NULL,
        server_id INTEGER NOT NULL,
        notify_on_join INTEGER DEFAULT 1,
        subscribed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, server_id),
        FOREIGN KEY (server_id) REFERENCES minecraft_servers(server_id) ON DELETE CASCADE
    );
    
    CREATE INDEX IF NOT EXISTS idx_mc_user_subs_server 
    ON minecraft_user_subscriptions(server_id);
    
    CREATE TABLE IF NOT EXISTS minecraft_player_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        server_id INTEGER NOT NULL,
        player_name TEXT NOT NULL,
        player_uuid TEXT,
        joined_at INTEGER NOT NULL,
        FOREIGN KEY (server_id) REFERENCES minecraft_servers(server_id) ON DELETE CASCADE
    );
    
    CREATE INDEX IF NOT EXISTS idx_mc_player_history_server 
    ON minecraft_player_history(server_id, joined_at);
`);

const dbModule = {
    setConfig: (guildId, voiceChannelId, notificationChannelId, roleId) => {
        const stmt = db.prepare(`
            INSERT INTO configs (guild_id, voice_channel_id, notification_channel_id, role_id)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(guild_id, voice_channel_id) DO UPDATE SET
                notification_channel_id = excluded.notification_channel_id,
                role_id = excluded.role_id,
                created_at = CURRENT_TIMESTAMP
        `);
        return stmt.run(guildId, voiceChannelId, notificationChannelId, roleId);
    },

    getConfig: (guildId, voiceChannelId) => {
        const stmt = db.prepare('SELECT * FROM configs WHERE guild_id = ? AND voice_channel_id = ?');
        return stmt.get(guildId, voiceChannelId);
    },

    getConfigsByGuild: (guildId) => {
        const stmt = db.prepare('SELECT * FROM configs WHERE guild_id = ?');
        return stmt.all(guildId);
    },

    deleteConfig: (guildId, voiceChannelId) => {
        const stmt = db.prepare('DELETE FROM configs WHERE guild_id = ? AND voice_channel_id = ?');
        return stmt.run(guildId, voiceChannelId);
    },

    deleteAllConfigs: (guildId) => {
        const stmt = db.prepare('DELETE FROM configs WHERE guild_id = ?');
        return stmt.run(guildId);
    },

    getAllConfigs: () => {
        const stmt = db.prepare('SELECT * FROM configs');
        return stmt.all();
    },

    subscribeDM: (userId, guildId, voiceChannelId) => {
        const stmt = db.prepare(`
            INSERT INTO dm_subscriptions (user_id, guild_id, voice_channel_id)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id, guild_id, voice_channel_id) DO NOTHING
        `);
        return stmt.run(userId, guildId, voiceChannelId);
    },

    unsubscribeDM: (userId, guildId, voiceChannelId) => {
        const stmt = db.prepare('DELETE FROM dm_subscriptions WHERE user_id = ? AND guild_id = ? AND voice_channel_id = ?');
        return stmt.run(userId, guildId, voiceChannelId);
    },

    getDMSubscriptions: (userId, guildId) => {
        const stmt = db.prepare('SELECT voice_channel_id FROM dm_subscriptions WHERE user_id = ? AND guild_id = ?');
        return stmt.all(userId, guildId);
    },

    getDMSubscribersForChannel: (guildId, voiceChannelId) => {
        const stmt = db.prepare('SELECT user_id FROM dm_subscriptions WHERE guild_id = ? AND voice_channel_id = ?');
        return stmt.all(guildId, voiceChannelId);
    },

    checkCooldown: (userId, guildId, voiceChannelId, cooldownMinutes = 40) => {
        const stmt = db.prepare('SELECT last_notification FROM cooldowns WHERE user_id = ? AND guild_id = ? AND voice_channel_id = ?');
        const row = stmt.get(userId, guildId, voiceChannelId);
        
        if (!row) return { onCooldown: false, remainingMinutes: 0 };
        
        const now = Date.now();
        const cooldownMs = cooldownMinutes * 60 * 1000;
        const timeDiff = now - row.last_notification;
        
        if (timeDiff < cooldownMs) {
            const remainingMinutes = Math.ceil((cooldownMs - timeDiff) / 60000);
            return { onCooldown: true, remainingMinutes };
        }
        
        return { onCooldown: false, remainingMinutes: 0 };
    },

    setCooldown: (userId, guildId, voiceChannelId) => {
        const stmt = db.prepare(`
            INSERT INTO cooldowns (user_id, guild_id, voice_channel_id, last_notification)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id, guild_id, voice_channel_id) DO UPDATE SET
                last_notification = excluded.last_notification
        `);
        return stmt.run(userId, guildId, voiceChannelId, Date.now());
    },

    clearOldCooldowns: (maxAgeHours = 24) => {
        const cutoff = Date.now() - (maxAgeHours * 60 * 60 * 1000);
        const stmt = db.prepare('DELETE FROM cooldowns WHERE last_notification < ?');
        return stmt.run(cutoff);
    },

    addMinecraftServer: (ip, port, name = null) => {
        const stmt = db.prepare(`
            INSERT INTO minecraft_servers (ip, port, name)
            VALUES (?, ?, ?)
            ON CONFLICT(ip, port) DO UPDATE SET
                name = COALESCE(excluded.name, minecraft_servers.name)
            RETURNING server_id
        `);
        return stmt.get(ip, port, name);
    },

    getMinecraftServer: (ip, port) => {
        const stmt = db.prepare('SELECT * FROM minecraft_servers WHERE ip = ? AND port = ?');
        return stmt.get(ip, port);
    },

    getMinecraftServerById: (serverId) => {
        const stmt = db.prepare('SELECT * FROM minecraft_servers WHERE server_id = ?');
        return stmt.get(serverId);
    },

    getAllMinecraftServers: () => {
        const stmt = db.prepare('SELECT * FROM minecraft_servers');
        return stmt.all();
    },

    updateMinecraftServerStatus: (serverId, playerCount, maxPlayers, sample, motd, version, isOnline) => {
        const stmt = db.prepare(`
            UPDATE minecraft_servers 
            SET last_player_count = ?, last_max_players = ?, last_sample = ?, 
                last_motd = ?, last_version = ?, last_check = ?, is_online = ?
            WHERE server_id = ?
        `);
        return stmt.run(playerCount, maxPlayers, JSON.stringify(sample || []), motd, version, Date.now(), isOnline ? 1 : 0, serverId);
    },

    deleteMinecraftServer: (serverId) => {
        const stmt = db.prepare('DELETE FROM minecraft_servers WHERE server_id = ?');
        return stmt.run(serverId);
    },

    subscribeGuildToMinecraftServer: (guildId, serverId, notificationChannelId, roleId = null) => {
        const stmt = db.prepare(`
            INSERT INTO minecraft_guild_subscriptions (guild_id, server_id, notification_channel_id, role_id)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(guild_id, server_id) DO UPDATE SET
                notification_channel_id = excluded.notification_channel_id,
                role_id = excluded.role_id
        `);
        return stmt.run(guildId, serverId, notificationChannelId, roleId);
    },

    unsubscribeGuildFromMinecraftServer: (guildId, serverId) => {
        const stmt = db.prepare('DELETE FROM minecraft_guild_subscriptions WHERE guild_id = ? AND server_id = ?');
        return stmt.run(guildId, serverId);
    },

    getGuildMinecraftSubscriptions: (guildId) => {
        const stmt = db.prepare(`
            SELECT gs.*, s.ip, s.port, s.name, s.last_player_count, s.last_max_players, s.is_online
            FROM minecraft_guild_subscriptions gs
            JOIN minecraft_servers s ON gs.server_id = s.server_id
            WHERE gs.guild_id = ?
        `);
        return stmt.all(guildId);
    },

    getAllGuildSubscriptionsForServer: (serverId) => {
        const stmt = db.prepare(`
            SELECT gs.*, s.ip, s.port, s.name
            FROM minecraft_guild_subscriptions gs
            JOIN minecraft_servers s ON gs.server_id = s.server_id
            WHERE gs.server_id = ?
        `);
        return stmt.all(serverId);
    },

    subscribeUserToMinecraftServer: (userId, serverId) => {
        const stmt = db.prepare(`
            INSERT INTO minecraft_user_subscriptions (user_id, server_id)
            VALUES (?, ?)
            ON CONFLICT(user_id, server_id) DO NOTHING
        `);
        return stmt.run(userId, serverId);
    },

    unsubscribeUserFromMinecraftServer: (userId, serverId) => {
        const stmt = db.prepare('DELETE FROM minecraft_user_subscriptions WHERE user_id = ? AND server_id = ?');
        return stmt.run(userId, serverId);
    },

    getUserMinecraftSubscriptions: (userId) => {
        const stmt = db.prepare(`
            SELECT us.*, s.ip, s.port, s.name, s.last_player_count, s.last_max_players, s.is_online
            FROM minecraft_user_subscriptions us
            JOIN minecraft_servers s ON us.server_id = s.server_id
            WHERE us.user_id = ?
        `);
        return stmt.all(userId);
    },

    getAllUserSubscriptionsForServer: (serverId) => {
        const stmt = db.prepare('SELECT user_id FROM minecraft_user_subscriptions WHERE server_id = ?');
        return stmt.all(serverId);
    },

    addPlayerToHistory: (serverId, playerName, playerUuid = null) => {
        const stmt = db.prepare(`
            INSERT INTO minecraft_player_history (server_id, player_name, player_uuid, joined_at)
            VALUES (?, ?, ?, ?)
        `);
        return stmt.run(serverId, playerName, playerUuid, Date.now());
    },

    cleanOldPlayerHistory: (maxAgeHours = 24) => {
        const cutoff = Date.now() - (maxAgeHours * 60 * 60 * 1000);
        const stmt = db.prepare('DELETE FROM minecraft_player_history WHERE joined_at < ?');
        return stmt.run(cutoff);
    }
};

module.exports = dbModule;
