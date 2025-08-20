using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;
using System.Collections.Concurrent;

namespace web.Authentication
{
    public class SignalRAuthenticationMiddleware
    {
        private readonly RequestDelegate _next;
        private static readonly ConcurrentDictionary<string, ClaimsPrincipal> _userSessions = new();

        public SignalRAuthenticationMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            // Handle SignalR negotiation
            if (context.Request.Path.StartsWithSegments("/chatHub/negotiate"))
            {
                Console.WriteLine("Processing SignalR negotiation request");
                
                // Extract authorization header
                var authHeader = context.Request.Headers["Authorization"].FirstOrDefault();
                var customHeader = context.Request.Headers["X-Custom-Header"].FirstOrDefault();
                
                Console.WriteLine($"Auth Header in middleware: {authHeader}");
                Console.WriteLine($"Custom Header in middleware: {customHeader}");
                
                if (!string.IsNullOrEmpty(authHeader) && authHeader.StartsWith("Bearer "))
                {
                    var token = authHeader.Substring("Bearer ".Length).Trim();
                    
                    // Validate token here (simplified example)
                    if (IsValidToken(token))
                    {
                        // Create claims identity
                        var claims = new[]
                        {
                            new Claim(ClaimTypes.Name, "AuthenticatedUser"),
                            new Claim("token", token),
                            new Claim("custom-header", customHeader ?? "")
                        };
                        
                        var identity = new ClaimsIdentity(claims, "Bearer");
                        var principal = new ClaimsPrincipal(identity);
                        context.User = principal;
                        
                        Console.WriteLine("User authenticated during negotiation");
                    }
                }
            }
            
            // Handle SignalR connection with access_token
            if (context.Request.Path.StartsWithSegments("/chatHub") && 
                context.Request.Query.ContainsKey("access_token"))
            {
                var accessToken = context.Request.Query["access_token"].FirstOrDefault();
                Console.WriteLine($"Processing SignalR connection with access_token: {accessToken}");
                
                if (!string.IsNullOrEmpty(accessToken) && accessToken.StartsWith("Bearer "))
                {
                    var token = accessToken.Substring("Bearer ".Length).Trim();
                    
                    if (IsValidToken(token))
                    {
                        // Create claims identity
                        var claims = new[]
                        {
                            new Claim(ClaimTypes.Name, "AuthenticatedUser"),
                            new Claim("token", token),
                            new Claim("connectionId", context.Request.Query["connectionId"].FirstOrDefault() ?? "")
                        };
                        
                        var identity = new ClaimsIdentity(claims, "Bearer");
                        var principal = new ClaimsPrincipal(identity);
                        context.User = principal;
                        
                        Console.WriteLine("User authenticated during connection");
                    }
                }
            }

            await _next(context);
        }

        private bool IsValidToken(string token)
        {
            // Implement your token validation logic here
            // For demo purposes, just check if it's not empty
            Console.WriteLine($"Validating token: {token}");
            return !string.IsNullOrEmpty(token);
        }
    }

    public static class SignalRAuthenticationMiddlewareExtensions
    {
        public static IApplicationBuilder UseSignalRAuthentication(
            this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<SignalRAuthenticationMiddleware>();
        }
    }
}
