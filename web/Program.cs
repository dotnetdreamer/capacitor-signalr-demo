using web.Hubs;
using web.Middleware;

var builder = WebApplication.CreateBuilder(args);

// Configure the application to listen on all interfaces
builder.WebHost.UseUrls("http://0.0.0.0:5236");

// Add services to the container.
builder.Services.AddControllersWithViews();

// Add CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", builder =>
    {
        builder.AllowAnyMethod()
               .AllowAnyHeader()
               .SetIsOriginAllowed(origin => true) // Allow any origin
               .AllowCredentials(); // Important for SignalR
    });
});

builder.Services.AddSignalR();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
}

app.UseRouting();

// Use CORS
app.UseCors("CorsPolicy");

// Add SignalR header middleware
app.UseSignalRHeaders();

app.UseAuthorization();

app.MapStaticAssets();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();


app.MapHub<ChatHub>("/chatHub");

app.Run();
