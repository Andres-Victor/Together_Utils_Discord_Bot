// Usamos require que es la sintaxis nativa tradicional de Node.js
const util = require('minecraft-server-util');

const serverIP = 'sfgaming.dat.gg'; 
const serverPort = 17070; // Tu puerto correcto descifrado 🚀

async function getServerData() {
    try {
        // Consultamos usando el puerto específico
        const result = await util.status(serverIP, serverPort);
        
        console.log('--- Server Status Data ---');
        console.log(`Version: ${result.version.name}`);
        console.log(`Protocol Version: ${result.version.protocol}`);
        console.log(`Players Online: ${result.players.online} / ${result.players.max}`);
        console.log(`Players Online: ${result.players.sample[0].name}`);
        console.log(`MOTD (Clean Text): ${result.motd.clean}`);
        console.log(`Latency/Ping: ${result.roundTripLatency}ms`);
        
    } catch (error) {
        console.error('Error fetching server data:', error);
    }
}

getServerData();
