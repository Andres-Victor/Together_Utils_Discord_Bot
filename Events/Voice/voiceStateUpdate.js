const db = require('../../Database/db');

module.exports = {
    name: "voiceStateUpdate",
    async execute(oldState, newState, client) {
        const guildId = newState.guild.id;
        const userId = newState.member.id;
        const member = newState.member;

        const joinedChannel = !oldState.channelId && newState.channelId;
        if (!joinedChannel) return;

        const voiceChannelId = newState.channelId;
        const config = db.getConfig(guildId, voiceChannelId);
        
        if (!config) return;

        if (member.user.bot) return;

        const cooldownCheck = db.checkCooldown(userId, guildId, voiceChannelId, 40);
        if (cooldownCheck.onCooldown) {
            console.log(`[COOLDOWN] ${member.user.tag} en cooldown por ${cooldownCheck.remainingMinutes} minutos`);
            return;
        }

        try {
            let publicNotificationSent = false;

            if (config.role_id) {
                let notificationChannel;
                
                if (config.notification_channel_id) {
                    notificationChannel = await client.channels.fetch(config.notification_channel_id).catch(() => null);
                }
                
                if (!notificationChannel) {
                    notificationChannel = newState.guild.systemChannel;
                }
                
                if (notificationChannel) {
                    const roleMention = `<@&${config.role_id}>`;
                    const channelMention = `<#${voiceChannelId}>`;

                    const embed = {
                        color: 0x00FF00,
                        title: "🔊 Alguien se unió al canal de voz",
                        description: `${member} se ha unido a ${channelMention}`,
                        thumbnail: {
                            url: member.user.displayAvatarURL({ dynamic: true })
                        },
                        footer: {
                            text: `Usuario: ${member.user.tag} • Cooldown: 40 min`
                        },
                        timestamp: new Date()
                    };

                    await notificationChannel.send({
                        content: roleMention,
                        embeds: [embed],
                        allowedMentions: { roles: [config.role_id] }
                    });
                    publicNotificationSent = true;
                }
            }

            const dmSubscribers = db.getDMSubscribersForChannel(guildId, voiceChannelId);
            const voiceChannel = await client.channels.fetch(voiceChannelId);

            for (const sub of dmSubscribers) {
                if (sub.user_id === userId) continue;

                try {
                    const subscriber = await client.users.fetch(sub.user_id);
                    
                    const dmEmbed = {
                        color: 0x5865F2,
                        title: "🔔 Notificación de Canal de Voz",
                        description: `**${member.user.tag}** se ha unido a **${voiceChannel.name}** en **${newState.guild.name}**`,
                        thumbnail: {
                            url: member.user.displayAvatarURL({ dynamic: true })
                        },
                        fields: [
                            { name: "Servidor", value: newState.guild.name, inline: true },
                            { name: "Canal", value: voiceChannel.name, inline: true }
                        ],
                        footer: {
                            text: "No respondas a este mensaje • Cooldown: 40 min"
                        },
                        timestamp: new Date()
                    };

                    await subscriber.send({ embeds: [dmEmbed] });
                } catch (dmError) {
                    console.log(`[DM ERROR] No se pudo enviar DM a ${sub.user_id}: ${dmError.message}`);
                }
            }

            db.setCooldown(userId, guildId, voiceChannelId);
            
            const dmCount = dmSubscribers.filter(s => s.user_id !== userId).length;
            console.log(`[NOTIFICACIÓN] ${member.user.tag} en ${newState.guild.name}/${voiceChannel.name} | Pública: ${publicNotificationSent} | DMs: ${dmCount}`);

        } catch (error) {
            console.error("[ERROR] Error al enviar notificación:", error);
        }
    }
};
