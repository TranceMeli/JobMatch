using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using RefreshTokens.Api.Entities;

namespace RefreshTokens.Api.Controllers;

public abstract class ApiControllerBase : ControllerBase
{
    protected string UserId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? User.FindFirstValue("sub")
        ?? throw new InvalidOperationException("Keine User-ID im Token gefunden.");

    protected bool IsApplicant => User.IsInRole(Roles.User);

    protected BadRequestObjectResult Invalid(string message) => BadRequest(new { error = message });

    protected NotFoundObjectResult Missing(string message) => NotFound(new { error = message });
}
