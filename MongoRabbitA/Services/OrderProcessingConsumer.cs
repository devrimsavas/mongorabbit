using System.Text;
using System.Text.Json;
using MongoRabbitA.Models;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;

namespace MongoRabbitA.Services
{
    public class OrderProcessingConsumer : BackgroundService
    {
        private static readonly TimeSpan ReconnectDelay = TimeSpan.FromSeconds(5);

        private readonly ConnectionFactory _factory;
        private readonly MongoDbService _productService;
        private readonly MongoOrderService _orderService;
        private readonly ILogger<OrderProcessingConsumer> _logger;

        public OrderProcessingConsumer(
            IConfiguration config,
            MongoDbService productService,
            MongoOrderService orderService,
            ILogger<OrderProcessingConsumer> logger)
        {
            var hostName = config["RabbitMQ:HostName"] ?? "localhost";
            _factory = new ConnectionFactory { HostName = hostName };
            _productService = productService;
            _orderService = orderService;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            // Reconnect loop: if the broker goes away (restart, network blip), wait and
            // rebuild the connection instead of dying silently.
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await ConsumeAsync(stoppingToken);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break; // normal shutdown
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "RabbitMQ consumer failed; reconnecting in {Delay}s", ReconnectDelay.TotalSeconds);
                    try { await Task.Delay(ReconnectDelay, stoppingToken); }
                    catch (OperationCanceledException) { break; }
                }
            }
        }

        private async Task ConsumeAsync(CancellationToken stoppingToken)
        {
            await using var connection = await _factory.CreateConnectionAsync(stoppingToken);
            await using var channel = await connection.CreateChannelAsync(cancellationToken: stoppingToken);

            // Declare the same topology the publisher uses (DLX + DLQ + main queue).
            await RabbitTopology.DeclareAsync(channel, stoppingToken);

            // Fetch one message at a time.
            await channel.BasicQosAsync(prefetchSize: 0, prefetchCount: 1, global: false, cancellationToken: stoppingToken);

            var consumer = new AsyncEventingBasicConsumer(channel);

            consumer.ReceivedAsync += async (sender, ea) =>
            {
                var correlationId = ea.BasicProperties?.CorrelationId ?? "No-Correlation-Id";
                try
                {
                    var body = ea.Body.ToArray();
                    var message = Encoding.UTF8.GetString(body);
                    var orderEvent = JsonSerializer.Deserialize<OrderCreateEvent>(message);

                    if (orderEvent != null)
                    {
                        _logger.LogInformation("[{CorrelationId}] Processing order {OrderId} for product {ProductId}", correlationId, orderEvent.OrderId, orderEvent.ProductId);

                        var updatedProduct = await _productService.UpdateStock(orderEvent.ProductId, -orderEvent.Amount);

                        if (updatedProduct != null)
                        {
                            // Stock sufficient: it was decremented atomically.
                            await _orderService.UpdateOrderStatusAsync(orderEvent.OrderId, OrderStatus.Completed);
                            _logger.LogInformation("[{CorrelationId}] Order {OrderId} Completed. Remaining stock: {Stock}", correlationId, orderEvent.OrderId, updatedProduct.QuantityInStock);
                        }
                        else
                        {
                            // Stock insufficient or product not found: cancel the order.
                            await _orderService.UpdateOrderStatusAsync(orderEvent.OrderId, OrderStatus.Cancelled);
                            _logger.LogWarning("[{CorrelationId}] Insufficient stock or product not found for ProductId: {ProductId}", correlationId, orderEvent.ProductId);
                        }
                    }

                    // Acknowledge so RabbitMQ removes the message.
                    await channel.BasicAckAsync(deliveryTag: ea.DeliveryTag, multiple: false);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "[{CorrelationId}] Failed to process message {DeliveryTag}", correlationId, ea.DeliveryTag);
                    // requeue:false -> the bad message goes to the dead-letter queue.
                    await channel.BasicNackAsync(deliveryTag: ea.DeliveryTag, multiple: false, requeue: false);
                }
            };

            await channel.BasicConsumeAsync(
                queue: RabbitTopology.OrderQueue,
                autoAck: false,
                consumer: consumer,
                cancellationToken: stoppingToken);

            // Stay alive until cancellation or the connection drops; returning on a drop
            // lets ExecuteAsync's loop rebuild the connection.
            var closed = new TaskCompletionSource();
            connection.ConnectionShutdownAsync += (_, _) =>
            {
                closed.TrySetResult();
                return Task.CompletedTask;
            };
            await using (stoppingToken.Register(() => closed.TrySetResult()))
            {
                await closed.Task;
            }

            stoppingToken.ThrowIfCancellationRequested();
        }
    }
}
