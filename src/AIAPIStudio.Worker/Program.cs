using AIAPIStudio.Worker;
Host.CreateDefaultBuilder(args).ConfigureServices(s=>s.AddHostedService<ScheduledWorker>()).Build().Run();
