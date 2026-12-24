using Microsoft.AspNetCore.Mvc;
using RefreshTokens.Api.Services;

namespace RefreshTokens.Api.Controllers;

/// <summary>
/// Test-Postfach. Enthält gültige Links zum Zurücksetzen von Passwörtern und existiert deshalb nur in der
/// Entwicklungsumgebung: Sonst ist <see cref="DevMailbox"/> nicht registriert und die Antwort ist 404.
/// </summary>
[ApiController]
[Route("api/dev/mailbox")]
public class DevMailboxController(IServiceProvider services) : ControllerBase
{
    [HttpGet]
    public IActionResult Get() =>
        services.GetService<DevMailbox>() is { } mailbox ? Ok(mailbox.GetAll()) : NotFound();
}
