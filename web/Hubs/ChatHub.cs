using Microsoft.AspNetCore.SignalR;

namespace web.Hubs
{
    public class ChatHub : Hub
    {
        public async Task SendMessage(string user, string message)
        {
            // Send to all clients except the sender to avoid duplicates
            await Clients.Others.SendAsync("ReceiveMessage", user, message);
        }

        public async Task JoinGroup(string groupName)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
            await Clients.Group(groupName).SendAsync("UserJoined", Context.ConnectionId, groupName);
        }

        public async Task LeaveGroup(string groupName)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
            await Clients.Group(groupName).SendAsync("UserLeft", Context.ConnectionId, groupName);
        }

        public override async Task OnConnectedAsync()
        {
            var ctx = Context.GetHttpContext();
            var headers = ctx?.Request.Headers;

            // Get access token from query parameters (where SignalR puts the accessToken)
            var accessToken = ctx?.Request.Query["access_token"].FirstOrDefault();
            
            // Parse custom data from access token
            string customData = "";
            if (!string.IsNullOrEmpty(accessToken) && accessToken.Contains("|"))
            {
                var parts = accessToken.Split('|');
                if (parts.Length > 1)
                {
                    customData = parts[1]; // Get the custom part after the |
                }
            }
            
            Console.WriteLine($"Connection established:");
            Console.WriteLine($"ConnectionId: {Context.ConnectionId}");
            Console.WriteLine($"Access Token: {accessToken}");
            Console.WriteLine($"Custom Data from Token: {customData}");
            Console.WriteLine($"X-Custom-Header from negotiation: {headers?["X-Custom-Header"].FirstOrDefault()}");
            Console.WriteLine($"User Agent: {headers?["User-Agent"].FirstOrDefault()}");
            Console.WriteLine($"Origin: {headers?["Origin"].FirstOrDefault()}");
            
            await Clients.All.SendAsync("UserConnected", Context.ConnectionId);
            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            await Clients.All.SendAsync("UserDisconnected", Context.ConnectionId);
            await base.OnDisconnectedAsync(exception);
        }
    }
}
