using System.Collections.Concurrent;

namespace web.Middleware
{
    public class SignalRHeaderMiddleware
    {
        private readonly RequestDelegate _next;
        private static readonly ConcurrentDictionary<string, string> _customHeaders = new();

        public SignalRHeaderMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            // Check if this is a SignalR negotiation request
            if (context.Request.Path.StartsWithSegments("/chatHub/negotiate"))
            {
                // Capture custom headers during negotiation
                var customHeader = context.Request.Headers["X-Custom-Header"].FirstOrDefault();
                if (!string.IsNullOrEmpty(customHeader))
                {
                    // Store it in HttpContext.Items for this request
                    context.Items["X-Custom-Header"] = customHeader;
                    Console.WriteLine($"Captured X-Custom-Header during negotiation: {customHeader}");
                }
            }
            
            // Check if this is a SignalR connection request with access_token
            else if (context.Request.Path.StartsWithSegments("/chatHub") && 
                     context.Request.Query.ContainsKey("access_token"))
            {
                // For WebSocket connections, we can't access the original headers
                // But we can pass custom data through the access_token or other query parameters
                var accessToken = context.Request.Query["access_token"].FirstOrDefault();
                if (!string.IsNullOrEmpty(accessToken))
                {
                    // Store access token info in context items
                    context.Items["AccessToken"] = accessToken;
                }
            }

            await _next(context);
        }
    }

    public static class SignalRHeaderMiddlewareExtensions
    {
        public static IApplicationBuilder UseSignalRHeaders(this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<SignalRHeaderMiddleware>();
        }
    }
}
