const express = require('express');

function startWebServer(port = process.env.PORT || 3000) {
    const app = express();

    app.use(express.json());

    // Ruta raíz para UptimeRobot/Render
    app.get('/', (req, res) => {
        res.status(200).json({
            status: 'ok',
            service: 'Together Tools Discord Bot',
            uptime: process.uptime(),
            timestamp: new Date().toISOString()
        });
    });

    // Ruta básica de health check
    app.get('/health', (req, res) => {
        res.status(200).json({
            status: 'healthy',
            uptime: Math.floor(process.uptime()),
            memory: process.memoryUsage(),
            timestamp: new Date().toISOString()
        });
    });

    const server = app.listen(port, () => {
        console.log(`🌐 Servidor web activo en puerto ${port}`);
    });

    return { app, server };
}

module.exports = { startWebServer };
