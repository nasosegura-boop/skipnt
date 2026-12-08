using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using skipn_t_API.models;

namespace skipn_t_API.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController(SkipntDBContext db) : ControllerBase
{
    private readonly PasswordHasher<Users> _hasher = new();

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<AuthUserDto>> Login(LoginRequest request)
    {
        var user = await db.Users
            .Include(item => item.Usuario)
            .SingleOrDefaultAsync(item => item.NombreUsuario == request.Nombreusuario.Trim());

        if (user?.Usuario is null ||
            user.NumCont_Usuario is null ||
            _hasher.VerifyHashedPassword(user, user.Contrasena, request.Contrasena) == PasswordVerificationResult.Failed)
            return Unauthorized("Usuario o contraseña incorrectos.");

        var role = user.Usuario.RolPersona switch
        {
            Roles.Admin => "admin",
            Roles.Maestro => "docente",
            _ => null
        };

        if (role is null)
            return Unauthorized("La persona asociada no tiene un rol con acceso al sistema.");

        var fullName = $"{user.Usuario.Nombre} {user.Usuario.ApellidoP} {user.Usuario.ApellidoM}".Trim();
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.NombreUsuario),
            new Claim(ClaimTypes.Role, role),
            new Claim("numControl", user.NumCont_Usuario.Value.ToString()),
            new Claim("fullName", fullName)
        };
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity));

        return Ok(new AuthUserDto(user.NombreUsuario, role, user.NumCont_Usuario.Value, fullName));
    }

    [HttpGet("me")]
    public ActionResult<AuthUserDto> Me()
    {
        var role = User.FindFirstValue(ClaimTypes.Role);
        var username = User.Identity?.Name;
        var fullName = User.FindFirstValue("fullName");
        var controlValue = User.FindFirstValue("numControl");
        return role is null || username is null || fullName is null || !int.TryParse(controlValue, out var numControl)
            ? Unauthorized()
            : Ok(new AuthUserDto(username, role, numControl, fullName));
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }
}

public sealed record LoginRequest(
    [param: Required] string Nombreusuario,
    [param: Required] string Contrasena);
public sealed record AuthUserDto(string Username, string Role, int NumControl, string FullName);
