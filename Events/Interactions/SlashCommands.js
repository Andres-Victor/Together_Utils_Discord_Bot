const { ChatInputCommandInteraction } = require('discord.js');

module.exports = {
    name: "interactionCreate",
    /**
     * 
     * @param {ChatInputCommandInteraction} interaction 
     */
    execute(interaction, client){
        if(!interaction.isChatInputCommand()) return;

        const command = client.commands.get(interaction.commandName);

        if(!command) 
        return interaction.reply({
            content: "Este comando esta desactualizado",
            ephemeral: true,
        });

        if(command.developer && interaction.user.id !== "541797382178865154")
        {
            interaction.reply({
                content: "Este comando es solo para desarrolladores",
                ephemeral: true,
            })
        }

        command.execute(interaction, client);
    },
};