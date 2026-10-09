namespace AIAPIStudio.Worker;
public sealed class ScheduledWorker(ILogger<ScheduledWorker> log):BackgroundService
{
 protected override async Task ExecuteAsync(CancellationToken stoppingToken)
 { while(!stoppingToken.IsCancellationRequested){log.LogInformation("AI API Studio scheduler heartbeat: {time}",DateTimeOffset.UtcNow);await Task.Delay(TimeSpan.FromMinutes(1),stoppingToken);} }
}