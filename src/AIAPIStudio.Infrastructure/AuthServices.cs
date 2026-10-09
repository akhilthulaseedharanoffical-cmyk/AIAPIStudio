using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using AIAPIStudio.Application;
using AIAPIStudio.Domain;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace AIAPIStudio.Infrastructure;
public sealed class TokenService(IConfiguration config):ITokenService
{
    public string Create(User user)
    {
        var key=config["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key missing");
        var claims=new[]{new Claim(JwtRegisteredClaimNames.Sub,user.Id.ToString()),new Claim(JwtRegisteredClaimNames.Email,user.Email),new Claim(ClaimTypes.Name,user.DisplayName)};
        var creds=new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),SecurityAlgorithms.HmacSha256);
        return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(claims:claims,expires:DateTime.UtcNow.AddHours(8),signingCredentials:creds));
    }
}