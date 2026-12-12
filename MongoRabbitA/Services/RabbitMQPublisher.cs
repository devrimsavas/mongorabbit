// Publishes an OrderCreateEvent to RabbitMQ when an order is created.
using System.Text.Json;
using MongoRabbitA.Models;
using RabbitMQ.Client;

namespace MongoRabbitA.Services
{
    public class RabbitMQPublisher : IAsyncDisposable
    {
        private readonly ConnectionFactory _factory;
        private readonly SemaphoreSlim _initLock = new(1, 1);
        private IConnection? _connection;
        private IChannel? _channel;

        public RabbitMQPublisher(IConfiguration config)
        {
            // read from appsettings
            var hostName = config["RabbitMQ:HostName"] ?? "localhost";
            _factory = new ConnectionFactory { HostName = hostName };
        }

        /// <summary>
        /// Returns a live channel, creating (or re-creating) the connection and channel
        /// on demand. The connection is long-lived and reused across publishes instead of
        /// being opened and torn down for every message.
        /// </summary>
        private async Task<IChannel> GetChannelAsync(CancellationToken ct)
        {
            if (_channel is { IsOpen: true }) return _channel;

            await _initLock.WaitAsync(ct);
            try
            {
                if (_channel is { IsOpen: true }) return _channel;

                // Drop anything that has gone stale before reconnecting.
                if (_channel is not null) { await _channel.DisposeAsync(); _channel = null; }
                if (_connection is not null && !_connection.IsOpen) { await _connection.DisposeAsync(); _connection = null; }

                _connection ??= await _factory.CreateConnectionAsync(ct);

                // Publisher confirms: BasicPublishAsync then waits for the broker to
                // acknowledge the message and throws if it is not accepted, so a publish
                // can no longer fail silently.
                _channel = await _connection.CreateChannelAsync(
                    new CreateChannelOptions(
                        publisherConfirmationsEnabled: true,
                        publisherConfirmationTrackingEnabled: true),
                    cancellationToken: ct);

                // Make sure the queue exists before we publish to it.
                await RabbitTopology.DeclareAsync(_channel, ct);
                return _channel;
            }
            finally
            {
                _initLock.Release();
            }
        }

        public async Task PublishOrderCreatedAsync(OrderCreateEvent orderEvent, string correlationId, CancellationToken ct = default)
        {
            var channel = await GetChannelAsync(ct);

            var body = JsonSerializer.SerializeToUtf8Bytes(orderEvent);
            var properties = new BasicProperties
            {
                CorrelationId = correlationId,
                Persistent = true, // survive a broker restart
            };

            // mandatory:true rejects an unroutable message instead of dropping it;
            // publisher confirms (above) make this await the broker acknowledgement.
            await channel.BasicPublishAsync(
                exchange: string.Empty,
                routingKey: RabbitTopology.OrderQueue,
                mandatory: true,
                basicProperties: properties,
                body: body,
                cancellationToken: ct);
        }

        public async ValueTask DisposeAsync()
        {
            if (_channel is not null) await _channel.DisposeAsync();
            if (_connection is not null) await _connection.DisposeAsync();
            _initLock.Dispose();
            GC.SuppressFinalize(this);
        }
    }
}
