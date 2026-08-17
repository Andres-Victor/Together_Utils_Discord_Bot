const { ChatInputCommandInteraction, SlashCommandBuilder } = require("discord.js")

module.exports = 
{
    data: new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Te respondere con ¡Pong! porque soy gracioso"),

    /**
     * 
     * @param {ChatInputCommandInteraction} interaction 
     */

    execute(interaction)
    {
        interaction.reply({
            content:"¡Pong!",
            ephemeral: true
        });
    }
};