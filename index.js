require('dotenv').config();
const { Client, Partials, GatewayIntentBits, Collection } = require('discord.js');
const { Guilds, GuildMembers, GuildMessages, MessageContent, GuildVoiceStates } = GatewayIntentBits;
const { User, Message, GuildMember, ThreadMember } = Partials;
const { startWebServer } = require('./Functions/webserver');

const client = new Client({
    intents: [Guilds, GuildMembers, GuildMember, GuildMessages, MessageContent, GuildVoiceStates],
    partials: [User, Message, GuildMember, ThreadMember]
});

const { loadEvents } = require('./Handlers/eventHandler');
const db = require('./Database/db');
const MinecraftHeartbeat = require('./Functions/minecraftHeartbeat');

client.events = new Collection();
client.commands = new Collection();

// Inicializar heartbeat de Minecraft
client.minecraftHeartbeat = new MinecraftHeartbeat(client);

// Iniciar servidor web para Render/UptimeRobot
startWebServer(process.env.PORT || 3000);

loadEvents(client);

client.login(process.env.DISCORD_TOKEN);
