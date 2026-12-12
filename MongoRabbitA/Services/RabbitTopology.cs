using RabbitMQ.Client;

namespace MongoRabbitA.Services
{
    /// <summary>
    /// Single source of truth for the RabbitMQ topology. Both the publisher and the
    /// consumer declare the queue through here, so they always use identical
    /// arguments — mismatched arguments would be rejected by the broker with a
    /// PRECONDITION_FAILED error.
    /// </summary>
    public static class RabbitTopology
    {
        public const string OrderQueue = "order-created-queue";
        public const string DeadLetterExchange = "order-dlx";
        public const string DeadLetterQueue = "order-dead-letter-queue";
        public const string DeadLetterRoutingKey = "order-dl-key";

        /// <summary>Declare the dead-letter exchange/queue and the main order queue.</summary>
        public static async Task DeclareAsync(IChannel channel, CancellationToken ct = default)
        {
            // Dead-letter exchange + queue: failed messages land here instead of being lost.
            await channel.ExchangeDeclareAsync(
                exchange: DeadLetterExchange,
                type: ExchangeType.Direct,
                durable: true,
                autoDelete: false,
                cancellationToken: ct);

            await channel.QueueDeclareAsync(
                queue: DeadLetterQueue,
                durable: true,
                exclusive: false,
                autoDelete: false,
                arguments: null,
                cancellationToken: ct);

            await channel.QueueBindAsync(
                queue: DeadLetterQueue,
                exchange: DeadLetterExchange,
                routingKey: DeadLetterRoutingKey,
                cancellationToken: ct);

            // Main queue routes rejected messages to the dead-letter exchange.
            var mainQueueArgs = new Dictionary<string, object?>
            {
                { "x-dead-letter-exchange", DeadLetterExchange },
                { "x-dead-letter-routing-key", DeadLetterRoutingKey }
            };

            await channel.QueueDeclareAsync(
                queue: OrderQueue,
                durable: true,
                exclusive: false,
                autoDelete: false,
                arguments: mainQueueArgs,
                cancellationToken: ct);
        }
    }
}
